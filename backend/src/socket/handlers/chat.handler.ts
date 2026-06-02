import { Server as SocketIOServer, Socket } from "socket.io";
import { SocketEvent } from "../socket.events";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";

const typingByConversation = new Map<
  string,
  Map<string, ReturnType<typeof setTimeout>>
>();

export async function registerChatHandlers(io: SocketIOServer, socket: Socket) {
  const userId = socket.data.userId as string;

  const conversations = await Conversation.find({
    participants: userId,
  }).select("_id");
  for (const conversation of conversations) {
    socket.join(`conversation:${conversation._id.toString()}`);
  }

  socket.on(
    SocketEvent.CHAT_JOIN_CONVERSATION,
    ({ conversationId }: { conversationId: string }) => {
      if (conversationId) socket.join(`conversation:${conversationId}`);
    },
  );

  socket.on(
    SocketEvent.CHAT_TYPING_START,
    ({ conversationId }: { conversationId: string }) => {
      if (!conversationId) return;

      let timers = typingByConversation.get(conversationId);
      if (!timers) {
        timers = new Map();
        typingByConversation.set(conversationId, timers);
      }

      const existing = timers.get(userId);
      if (existing) clearTimeout(existing);

      socket
        .to(`conversation:${conversationId}`)
        .emit(SocketEvent.CHAT_TYPING, {
          conversationId,
          userId,
          isTyping: true,
        });

      timers.set(
        userId,
        setTimeout(() => {
          timers?.delete(userId);
          socket
            .to(`conversation:${conversationId}`)
            .emit(SocketEvent.CHAT_TYPING, {
              conversationId,
              userId,
              isTyping: false,
            });
        }, 5000),
      );
    },
  );

  socket.on(
    SocketEvent.CHAT_TYPING_STOP,
    ({ conversationId }: { conversationId: string }) => {
      if (!conversationId) return;
      const timers = typingByConversation.get(conversationId);
      const existing = timers?.get(userId);
      if (existing) clearTimeout(existing);
      timers?.delete(userId);

      socket
        .to(`conversation:${conversationId}`)
        .emit(SocketEvent.CHAT_TYPING, {
          conversationId,
          userId,
          isTyping: false,
        });
    },
  );

  socket.on(
    SocketEvent.CHAT_MARK_READ,
    async ({ conversationId }: { conversationId: string }) => {
      if (!conversationId) return;

      const { markMessagesRead } = await import("@/services/message.service");
      try {
        await markMessagesRead(conversationId, userId);
      } catch (err) {
        console.warn("Failed to mark messages read:", err);
      }
    },
  );

  socket.on("disconnect", () => {
    for (const [convId, timers] of typingByConversation.entries()) {
      const timer = timers.get(userId);
      if (timer) clearTimeout(timer);
      timers.delete(userId);
      if (timers.size === 0) typingByConversation.delete(convId);

      socket.to(`conversation:${convId}`).emit(SocketEvent.CHAT_TYPING, {
        conversationId: convId,
        userId,
        isTyping: false,
      });
    }
  });
}
