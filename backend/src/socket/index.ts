/**
 * Barrel re-export — makes `@/socket` resolve to the socket module's public API
 * instead of the deleted legacy src/socket.ts monolith.
 */
export {
  initSocket,
  emitToUser,
  emitToConversation,
  joinUsersToConversationRoom,
  leaveUsersFromConversationRoom,
  vacateConversationRoom,
} from "./socket.server";
export { SocketEvent } from "./socket.events";
export type { SocketEventType } from "./socket.events";
