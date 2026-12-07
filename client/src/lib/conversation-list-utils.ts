import type {
  ConversationFilter,
  MessageWithStatus,
  PopulatedConversation,
  PopulatedMessage,
} from "@/types/chat";
import { getAttachmentKind, type AttachmentKind } from "./attachment-utils.ts";
import {
  DELETED_USER_NAME,
  getConversationPreview,
  getConversationTitle,
  normalizeReadBy,
} from "./chat-utils.ts";

export type ConversationFilterCounts = Record<ConversationFilter, number>;

export type PreviewTickStatus = "sending" | "error" | "sent" | "read" | null;

export interface ConversationPreviewMeta {
  text: string;
  senderPrefix: string;
  attachmentKind: AttachmentKind | null;
  attachmentCount: number;
  isDeleted: boolean;
  isEmpty: boolean;
  ownTickStatus: PreviewTickStatus;
}

/**
 * Computes cheap category counts in a single pass over conversations.
 */
export function computeConversationFilterCounts(
  conversations: PopulatedConversation[],
  currentUserId?: string
): ConversationFilterCounts {
  const counts: ConversationFilterCounts = {
    all: 0,
    unread: 0,
    dm: 0,
    groups: 0,
    archived: 0,
  };

  for (const conv of conversations) {
    const isArchived = Boolean(
      currentUserId && conv.archivedBy?.includes(currentUserId)
    );
    if (isArchived) {
      counts.archived += 1;
      continue;
    }

    counts.all += 1;
    if ((conv.unreadCount ?? 0) > 0) counts.unread += 1;
    if (conv.isGroup) counts.groups += 1;
    else counts.dm += 1;
  }

  return counts;
}

/**
 * Applies category filter and search query (title, preview, or participant handle).
 */
export function filterConversations(options: {
  conversations: PopulatedConversation[];
  currentUserId?: string;
  filter: ConversationFilter;
  searchQuery?: string;
}): PopulatedConversation[] {
  const { conversations, currentUserId, filter, searchQuery = "" } = options;

  const byCategory = conversations.filter((conv) => {
    const isArchived = Boolean(
      currentUserId && conv.archivedBy?.includes(currentUserId)
    );
    if (filter === "archived") return isArchived;
    if (isArchived) return false;

    if (filter === "unread") return (conv.unreadCount ?? 0) > 0;
    if (filter === "dm") return !conv.isGroup;
    if (filter === "groups") return conv.isGroup;
    return true;
  });

  const q = searchQuery.trim().toLowerCase();
  if (!q) return byCategory;

  return byCategory.filter((conversation) => {
    const title = getConversationTitle(conversation, currentUserId).toLowerCase();
    const preview = getConversationPreview(conversation, currentUserId).toLowerCase();
    if (title.includes(q) || preview.includes(q)) return true;

    return (conversation.participants ?? []).some((participant) => {
      if (!participant || participant._id === currentUserId) return false;
      const username = participant.username?.toLowerCase() ?? "";
      return username.includes(q.replace(/^@/, ""));
    });
  });
}

function getAttachmentFallbackText(kind: AttachmentKind): string {
  switch (kind) {
    case "image":
      return "Photo";
    case "video":
      return "Video";
    case "audio":
      return "Audio";
    default:
      return "Attachment";
  }
}

/**
 * Extracts structured last-message preview metadata (attachment icon kind,
 * own-message tick status, and clean text without raw emoji).
 */
export function getConversationPreviewMeta(
  conversation: PopulatedConversation,
  currentUserId?: string,
  latestSliceMessage?: PopulatedMessage | MessageWithStatus
): ConversationPreviewMeta {
  const sliceStatus =
    latestSliceMessage && "status" in latestSliceMessage
      ? latestSliceMessage.status
      : undefined;

  const targetMessage =
    sliceStatus === "sending" || sliceStatus === "error"
      ? latestSliceMessage
      : conversation.lastMessage;

  if (!targetMessage) {
    return {
      text: "No messages yet",
      senderPrefix: "",
      attachmentKind: null,
      attachmentCount: 0,
      isDeleted: false,
      isEmpty: true,
      ownTickStatus: null,
    };
  }

  if (targetMessage.isDeleted) {
    return {
      text: "This message was deleted",
      senderPrefix: "",
      attachmentKind: null,
      attachmentCount: 0,
      isDeleted: true,
      isEmpty: false,
      ownTickStatus: null,
    };
  }

  const attachments = targetMessage.attachments ?? [];
  const firstAttachment = attachments[0];
  const attachmentKind = firstAttachment
    ? getAttachmentKind(firstAttachment.type, firstAttachment.url)
    : null;

  const rawText = targetMessage.text?.trim() ?? "";
  const text =
    rawText ||
    (attachmentKind ? getAttachmentFallbackText(attachmentKind) : "No messages yet");

  const sender = targetMessage.senderId;
  const isOwn = Boolean(currentUserId && sender?._id === currentUserId);
  let senderPrefix = "";
  if (!sender) {
    senderPrefix = `${DELETED_USER_NAME}: `;
  } else if (isOwn) {
    senderPrefix = "";
  } else if (conversation.isGroup && sender.name?.trim()) {
    senderPrefix = `${sender.name.trim().split(/\s+/)[0]}: `;
  }

  let ownTickStatus: PreviewTickStatus = null;
  if (isOwn && currentUserId) {
    if (sliceStatus === "sending") {
      ownTickStatus = "sending";
    } else if (sliceStatus === "error") {
      ownTickStatus = "error";
    } else {
      const readIds = normalizeReadBy(targetMessage.readBy);
      const readByPeer = readIds.some((uid) => uid !== currentUserId);
      ownTickStatus = readByPeer ? "read" : "sent";
    }
  }

  return {
    text,
    senderPrefix,
    attachmentKind,
    attachmentCount: attachments.length,
    isDeleted: false,
    isEmpty: !rawText && attachments.length === 0,
    ownTickStatus,
  };
}

/**
 * Computes the next focused conversation ID for keyboard ArrowUp/ArrowDown/Home/End
 * roving-tabindex navigation across the visible filtered conversation list.
 */
export function getNextRovingConversationId(params: {
  ids: readonly string[];
  currentId: string | null;
  key: string;
}): string | null {
  const { ids, currentId, key } = params;
  if (ids.length === 0) return null;

  if (key === "Home") return ids[0];
  if (key === "End") return ids[ids.length - 1];

  const currentIdx = currentId ? ids.indexOf(currentId) : -1;
  if (key === "ArrowDown") {
    return currentIdx < 0 ? ids[0] : ids[(currentIdx + 1) % ids.length];
  }
  if (key === "ArrowUp") {
    return currentIdx < 0
      ? ids[ids.length - 1]
      : ids[(currentIdx - 1 + ids.length) % ids.length];
  }
  return null;
}
