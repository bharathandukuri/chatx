import { Server as SocketIOServer, Socket } from "socket.io";
import { Conversation } from "@/models/conversation.model";
import { conversationSocketPayloadSchema } from "@/schema/socket.schema";
import { assertParticipant, markMessagesRead } from "@/services/message";
import { SocketEvent } from "../socket.events";

// conversationId -> userId -> socketId -> timeout handle
const typingByConversation = new Map<
  string,
  Map<string, Map<string, ReturnType<typeof setTimeout>>>
>();

function sendAck(ack: unknown, response: { ok: boolean; [k: string]: unknown }) {
  if (typeof ack === "function") {
    ack(response);
  }
}

function parseConversationId(payload: unknown, ack?: unknown): string | null {
  const parsed = conversationSocketPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    sendAck(ack, {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payload",
    });
    return null;
  }
  return parsed.data.conversationId;
}

function clearTypingEntry(
  io: SocketIOServer,
  conversationId: string,
  userId: string,
  socketId: string,
) {
  const byUser = typingByConversation.get(conversationId);
  const bySocket = byUser?.get(userId);
  const timer = bySocket?.get(socketId);
  if (!timer || !bySocket || !byUser) return;

  clearTimeout(timer);
  bySocket.delete(socketId);

  if (bySocket.size > 0) return;

  byUser.delete(userId);
  if (byUser.size === 0) {
    typingByConversation.delete(conversationId);
  }

  io.to(`conversation:${conversationId}`)
    .except(`user:${userId}`)
    .emit(SocketEvent.CHAT_TYPING, {
      conversationId,
      userId,
      isTyping: false,
    });
}

/** Clears active typing timers for one user (or all users) in a conversation and notifies peers. */
export function clearUserTypingForConversation(
  io: SocketIOServer,
  conversationId: string,
  userId?: string,
) {
  const byUser = typingByConversation.get(conversationId);
  if (!byUser) return;

  const targetUserIds = userId ? [userId] : Array.from(byUser.keys());
  for (const uid of targetUserIds) {
    const bySocket = byUser.get(uid);
    if (!bySocket) continue;
    for (const socketId of Array.from(bySocket.keys())) {
      clearTypingEntry(io, conversationId, uid, socketId);
    }
  }
}

/** Registers authenticated and Zod-validated chat room, typing, and read handlers for a socket. */
export async function registerChatHandlers(io: SocketIOServer, socket: Socket) {
  const userId = socket.data.userId as string;

  socket.on(
    SocketEvent.CHAT_JOIN_CONVERSATION,
    async (payload: unknown, ack?: unknown) => {
      const conversationId = parseConversationId(payload, ack);
      if (!conversationId) return;

      try {
        await assertParticipant(conversationId, userId);
        await socket.join(`conversation:${conversationId}`);
        sendAck(ack, { ok: true });
      } catch (err) {
        sendAck(ack, {
          ok: false,
          error: err instanceof Error ? err.message : "Unauthorized",
        });
      }
    },
  );

  socket.on(
    SocketEvent.CHAT_TYPING_START,
    (payload: unknown, ack?: unknown) => {
      const conversationId = parseConversationId(payload, ack);
      if (!conversationId) return;

      const room = `conversation:${conversationId}`;
      if (!socket.rooms.has(room)) {
        sendAck(ack, {
          ok: false,
          error: "Not joined to conversation room",
        });
        return;
      }

      let byUser = typingByConversation.get(conversationId);
      if (!byUser) {
        byUser = new Map();
        typingByConversation.set(conversationId, byUser);
      }

      let bySocket = byUser.get(userId);
      if (!bySocket) {
        bySocket = new Map();
        byUser.set(userId, bySocket);
      }

      const existing = bySocket.get(socket.id);
      if (existing) clearTimeout(existing);

      io.to(room)
        .except(`user:${userId}`)
        .emit(SocketEvent.CHAT_TYPING, {
          conversationId,
          userId,
          isTyping: true,
        });

      bySocket.set(
        socket.id,
        setTimeout(() => {
          clearTypingEntry(io, conversationId, userId, socket.id);
        }, 5000),
      );
      sendAck(ack, { ok: true });
    },
  );

  socket.on(
    SocketEvent.CHAT_TYPING_STOP,
    (payload: unknown, ack?: unknown) => {
      const conversationId = parseConversationId(payload, ack);
      if (!conversationId) return;

      const room = `conversation:${conversationId}`;
      if (!socket.rooms.has(room)) {
        sendAck(ack, {
          ok: false,
          error: "Not joined to conversation room",
        });
        return;
      }

      clearTypingEntry(io, conversationId, userId, socket.id);
      sendAck(ack, { ok: true });
    },
  );

  socket.on(
    SocketEvent.CHAT_MARK_READ,
    async (payload: unknown, ack?: unknown) => {
      const conversationId = parseConversationId(payload, ack);
      if (!conversationId) return;

      try {
        const result = await markMessagesRead(conversationId, userId);
        sendAck(ack, { ok: true, ...result });
      } catch (err) {
        console.warn("Failed to mark messages read:", err);
        sendAck(ack, {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to mark read",
        });
      }
    },
  );

  socket.on("disconnect", () => {
    for (const convId of Array.from(typingByConversation.keys())) {
      clearTypingEntry(io, convId, userId, socket.id);
    }
  });

  const conversations = await Conversation.find({
    participants: userId,
  }).select("_id");
  if (socket.disconnected) return;
  for (const conversation of conversations) {
    await socket.join(`conversation:${conversation._id.toString()}`);
  }
}
