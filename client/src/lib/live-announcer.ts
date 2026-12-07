import type { PopulatedMessage } from "../types/chat";
import { getUserDisplayName } from "./chat-utils.ts";

export type LiveAnnouncementEntry = {
  id: string;
  text: string;
  seq: number;
};

/**
 * Formats a concise polite screen-reader announcement for a real-time incoming
 * peer message, returning null for own messages, system notices, deleted items,
 * or non-empty states that should not be announced.
 */
export function formatIncomingMessageAnnouncement(
  message: Pick<
    PopulatedMessage,
    "_id" | "senderId" | "text" | "attachments" | "isDeleted" | "isSystem"
  >,
  currentUserId: string | null | undefined
): string | null {
  if (!message?._id || message.isDeleted || message.isSystem) {
    return null;
  }

  const senderId = message.senderId?._id;
  if (currentUserId && senderId === currentUserId) {
    return null;
  }

  const senderName = getUserDisplayName(message.senderId);
  const rawText = (message.text ?? "").replace(/\s+/g, " ").trim();

  if (rawText) {
    const preview =
      rawText.length > 120 ? `${rawText.slice(0, 117)}...` : rawText;
    return `New message from ${senderName}: ${preview}`;
  }

  const count = message.attachments?.length ?? 0;
  if (count > 0) {
    const first = message.attachments?.[0];
    const mime = (first?.type ?? "").toLowerCase();
    const kindLabel = mime.startsWith("image/")
      ? "photo"
      : mime.startsWith("video/")
        ? "video"
        : mime.startsWith("audio/")
          ? "audio message"
          : "attachment";
    if (count === 1) {
      return `New message from ${senderName}: sent a ${kindLabel}`;
    }
    return `New message from ${senderName}: sent ${count} attachments`;
  }

  return null;
}

/**
 * Guards real-time live-region output so history loads, pagination prepends,
 * reconnect syncs, and already-seen IDs never flood screen readers.
 */
export function selectIncomingLiveAnnouncement(params: {
  message: Pick<
    PopulatedMessage,
    "_id" | "senderId" | "text" | "attachments" | "isDeleted" | "isSystem"
  >;
  conversationId: string;
  activeConversationId: string | null;
  currentUserId: string | null;
  alreadyExistsInHistory: boolean;
  announcedIds: Set<string>;
  prevSeq: number;
}): LiveAnnouncementEntry | null {
  const {
    message,
    conversationId,
    activeConversationId,
    currentUserId,
    alreadyExistsInHistory,
    announcedIds,
    prevSeq,
  } = params;

  if (!activeConversationId || conversationId !== activeConversationId) {
    return null;
  }

  if (alreadyExistsInHistory || !message._id || announcedIds.has(message._id)) {
    return null;
  }

  const formatted = formatIncomingMessageAnnouncement(message, currentUserId);
  if (!formatted) {
    return null;
  }

  announcedIds.add(message._id);
  return {
    id: message._id,
    text: formatted,
    seq: prevSeq + 1,
  };
}
