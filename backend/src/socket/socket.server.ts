import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "http";
import { env } from "@/config/env.config";
import { socketAuthMiddleware } from "./socket.middleware";
import { SocketEventType } from "./socket.events";
import { handlePresence } from "./handlers/presence.handler";
import {
  clearUserTypingForConversation,
  registerChatHandlers,
} from "./handlers/chat.handler";

let io: SocketIOServer;

export function initSocket(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.FRONTEND_URL,
      credentials: true,
    },
  });

  io.use(socketAuthMiddleware);

  io.on("connection", async (socket) => {
    await Promise.all([
      handlePresence(io, socket),
      registerChatHandlers(io, socket),
    ]);
  });

  return io;
}

export function emitToUser<T>(
  userId: string,
  event: SocketEventType,
  data: T,
): void {
  if (!io) {
    console.warn(`[Socket] io not initialized — cannot emit ${event}`);
    return;
  }
  io.to(`user:${userId}`).emit(event, data);
}

export function emitToConversation<T>(
  conversationId: string,
  event: SocketEventType,
  data: T,
  excludeUserId?: string,
): void {
  if (!io) return;

  const room = `conversation:${conversationId}`;
  if (excludeUserId) {
    io.to(room).except(`user:${excludeUserId}`).emit(event, data);
  } else {
    io.to(room).emit(event, data);
  }
}

/** Joins all connected sockets of the given users into a conversation room. */
export function joinUsersToConversationRoom(
  userIds: string[],
  conversationId: string,
): void {
  if (!io || userIds.length === 0) return;

  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  io.in(uniqueIds.map((id) => `user:${id}`)).socketsJoin(
    `conversation:${conversationId}`,
  );
}

/** Removes all connected sockets of the given users from a conversation room and clears typing state. */
export function leaveUsersFromConversationRoom(
  userIds: string[],
  conversationId: string,
): void {
  if (!io || userIds.length === 0) return;

  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  for (const uid of uniqueIds) {
    clearUserTypingForConversation(io, conversationId, uid);
  }

  io.in(uniqueIds.map((id) => `user:${id}`)).socketsLeave(
    `conversation:${conversationId}`,
  );
}

/** Clears typing state and forces every socket to leave the conversation room. */
export function vacateConversationRoom(conversationId: string): void {
  if (!io) return;

  clearUserTypingForConversation(io, conversationId);
  io.socketsLeave(`conversation:${conversationId}`);
}
