export const SocketEvent = {
  SESSION_REVOKED: "session:revoked",

  CHAT_NEW_MESSAGE: "chat:new_message",
  CHAT_TYPING: "chat:typing",
  CHAT_TYPING_START: "chat:typing_start",
  CHAT_TYPING_STOP: "chat:typing_stop",
  CHAT_MARK_READ: "chat:mark_read",
  CHAT_MESSAGES_READ: "chat:messages_read",
  CHAT_JOIN_CONVERSATION: "chat:join_conversation",
  CHAT_UPLOAD_PROGRESS: "chat:upload_progress",
  CHAT_MESSAGE_EDITED: "chat:message_edited",
  CHAT_MESSAGE_DELETED: "chat:message_deleted",
  CHAT_MESSAGE_REACTED: "chat:message_reacted",
  CONVERSATION_CREATED: "conversation:created",
  CONVERSATION_UPDATED: "conversation:updated",
  CONVERSATION_REMOVED: "conversation:removed",

  PRESENCE_ONLINE: "presence:online",
  PRESENCE_OFFLINE: "presence:offline",
  PRESENCE_SYNC: "presence:sync",
} as const;

export type TypingPayload = {
  conversationId: string;
  userId: string;
  isTyping: boolean;
};

export type MessagesReadPayload = {
  conversationId: string;
  userId: string;
  readAt: string;
};

export type PresenceSyncPayload = {
  onlineUserIds: string[];
  lastSeenByUser: Record<string, string>;
};
