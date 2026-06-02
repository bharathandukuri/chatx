import type { PopulatedConversation, PopulatedMessage } from "@/types/chat";
import type { ReadCursor } from "@/types/conversation";

export function getReadCursor(
  conversation: PopulatedConversation | null | undefined,
  userId?: string
): ReadCursor | undefined {
  if (!conversation?.readCursors || !userId) return undefined;
  return conversation.readCursors.find((c) => c.userId === userId);
}

export function messageIndex(
  messages: PopulatedMessage[],
  messageId?: string
): number {
  if (!messageId) return -1;
  return messages.findIndex((m) => m._id === messageId);
}

/** True if `message` is at or before the read cursor in chronological order. */
export function isAtOrBeforeCursor(
  message: PopulatedMessage,
  cursorMessageId: string | undefined,
  messages: PopulatedMessage[]
): boolean {
  if (!cursorMessageId) return false;
  if (message._id === cursorMessageId) return true;

  const msgIdx = messageIndex(messages, message._id);
  const cursorIdx = messageIndex(messages, cursorMessageId);
  if (msgIdx >= 0 && cursorIdx >= 0) return msgIdx <= cursorIdx;

  const cursorMsg = messages.find((m) => m._id === cursorMessageId);
  if (!cursorMsg) return false;
  return new Date(message.createdAt).getTime() <= new Date(cursorMsg.createdAt).getTime();
}

/** Last own message the other user has read (for "Seen" label). */
export function getLastSeenOwnMessageId(
  messages: PopulatedMessage[],
  currentUserId: string,
  otherCursorMessageId?: string
): string | null {
  if (!otherCursorMessageId) return null;

  let lastSeenId: string | null = null;
  for (const msg of messages) {
    if (msg.senderId._id !== currentUserId) continue;
    if (isAtOrBeforeCursor(msg, otherCursorMessageId, messages)) {
      lastSeenId = msg._id;
    }
  }
  return lastSeenId;
}

export function isMessageSeenByOther(
  message: PopulatedMessage,
  currentUserId: string,
  otherCursorMessageId: string | undefined,
  messages: PopulatedMessage[]
): boolean {
  if (message.senderId._id !== currentUserId) return false;
  return isAtOrBeforeCursor(message, otherCursorMessageId, messages);
}
