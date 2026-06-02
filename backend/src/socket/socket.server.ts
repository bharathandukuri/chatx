import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "http";
import { env } from "@/config/env.config";
import { socketAuthMiddleware } from "./socket.middleware";
import { SocketEventType } from "./socket.events";
import { handlePresence } from "./handlers/presence.handler";
import { registerChatHandlers } from "./handlers/chat.handler";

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
    const userId = socket.data.userId as string;
    const sessionId = socket.data.sessionId as string;

    await handlePresence(io, socket);
    registerChatHandlers(io, socket);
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
