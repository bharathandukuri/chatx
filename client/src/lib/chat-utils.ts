import { getUploadUrl } from "./api-base.ts";
import type { PopulatedConversation, PopulatedMessage } from "@/types/chat";
import type { PublicUser, User } from "@/types/user";
import type { FileDetails } from "@/types/file-details";
import { format, isToday, isYesterday } from "date-fns";

export const DELETED_USER_NAME = "Deleted user";

export function getUserDisplayName(
  user?: Pick<PublicUser, "name"> | null
): string {
  const trimmed = user?.name?.trim();
  return trimmed || DELETED_USER_NAME;
}

export function getOtherParticipant(
  participants?: (PublicUser | null)[] | null,
  currentUserId?: string
): PublicUser | undefined {
  return (participants ?? []).find(
    (participant): participant is PublicUser =>
      Boolean(participant) && participant!._id !== currentUserId
  );
}

export function normalizeReadBy(rawReadBy?: unknown[]): string[] {
  if (!Array.isArray(rawReadBy)) return [];
  const result: string[] = [];
  for (const item of rawReadBy) {
    if (item == null) continue;
    if (typeof item === "string") {
      if (item) result.push(item);
    } else if (typeof item === "object" && "_id" in item) {
      const id = (item as { _id?: unknown })._id;
      if (id != null && String(id)) result.push(String(id));
    }
  }
  return result;
}

export function getFileUrl(url?: string | null): string | undefined {
  return getUploadUrl(url);
}

export function getAvatarUrl(avatar?: FileDetails) {
  return getFileUrl(avatar?.url);
}

export function getInitials(name?: string) {
  const trimmed = name?.trim();
  if (!trimmed) return "?";
  return trimmed
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function resolveAvatarData(options: {
  user?: Pick<PublicUser, "name" | "avatar"> | null;
  avatar?: FileDetails | null;
  src?: string | null;
  name?: string | null;
}): { src: string | undefined; alt: string; initials: string } {
  const explicitName = options.name?.trim();
  const userName = options.user?.name?.trim();
  const alt = explicitName || getUserDisplayName(options.user);
  const initialsSource = explicitName || userName;
  const initials = initialsSource ? getInitials(initialsSource) : "?";

  let src: string | undefined;
  if (options.src !== undefined) {
    src = options.src ?? undefined;
  } else if (options.avatar !== undefined) {
    src = getAvatarUrl(options.avatar ?? undefined);
  } else {
    src = getAvatarUrl(options.user?.avatar);
  }

  return { src, alt, initials };
}

export function formatMessageTime(date: Date | string) {
  const value = new Date(date);
  if (isToday(value)) return format(value, "h:mm a");
  if (isYesterday(value)) return `Yesterday ${format(value, "h:mm a")}`;
  return format(value, "MMM d, h:mm a");
}

export function formatConversationTime(date?: Date | string) {
  if (!date) return "";
  const value = new Date(date);
  if (isToday(value)) return format(value, "h:mm a");
  if (isYesterday(value)) return "Yesterday";
  return format(value, "MMM d");
}

export function getConversationTitle(
  conversation: PopulatedConversation,
  currentUserId?: string
) {
  if (conversation.isGroup && conversation.name) {
    return conversation.name;
  }

  const participants = conversation.participants ?? [];
  const others = participants.filter(
    (participant): participant is PublicUser =>
      Boolean(participant) && participant!._id !== currentUserId
  );

  if (others.length === 0) {
    if (!conversation.isGroup && participants.some((p) => p === null)) {
      return DELETED_USER_NAME;
    }
    return "You";
  }

  return others.map((user) => getUserDisplayName(user)).join(", ");
}

export function getAttachmentPreviewLabel(
  attachments?: FileDetails[] | null
): string {
  if (!attachments || attachments.length === 0) return "";
  const first = attachments[0];
  if (isImageAttachment(first?.type, first?.url)) return "📷 Photo";
  if (
    first?.type?.startsWith("video/") ||
    /\.(mp4|webm|mov|avi|mkv)$/i.test(first?.url ?? "")
  ) {
    return "🎥 Video";
  }
  if (
    first?.type?.startsWith("audio/") ||
    /\.(mp3|wav|ogg|m4a|aac)$/i.test(first?.url ?? "")
  ) {
    return "🎵 Audio";
  }
  return "📎 Attachment";
}

export function getConversationPreview(
  conversation: PopulatedConversation,
  currentUserId?: string
) {
  const lastMessage = conversation.lastMessage;
  if (!lastMessage) return "No messages yet";
  if (lastMessage.isDeleted) return "This message was deleted";

  const content =
    lastMessage.text?.trim() ||
    getAttachmentPreviewLabel(lastMessage.attachments);
  if (!content) return "No messages yet";

  if (!lastMessage.senderId) {
    return `${DELETED_USER_NAME}: ${content}`;
  }

  const isOwn = lastMessage.senderId._id === currentUserId;
  const prefix = isOwn ? "You: " : "";
  return `${prefix}${content}`;
}

export function normalizeSocketMessage(raw: PopulatedMessage): PopulatedMessage {
  return {
    ...raw,
    conversationId: String(raw.conversationId),
    createdAt: new Date(raw.createdAt),
    updatedAt: new Date(raw.updatedAt),
    readBy: normalizeReadBy(raw.readBy),
    senderId:
      typeof raw.senderId === "object" && raw.senderId !== null
        ? (raw.senderId as PublicUser)
        : (raw.senderId ?? null),
    reactions: (raw.reactions ?? []).map((reaction) => ({
      ...reaction,
      userId:
        typeof reaction?.userId === "object" && reaction.userId !== null
          ? (reaction.userId as PublicUser)
          : null,
    })),
    replyTo: raw.replyTo
      ? {
          ...raw.replyTo,
          conversationId: String(
            raw.replyTo.conversationId ?? raw.conversationId
          ),
          readBy: normalizeReadBy(raw.replyTo.readBy),
          createdAt: new Date(raw.replyTo.createdAt),
          updatedAt: new Date(raw.replyTo.updatedAt),
          senderId:
            typeof raw.replyTo.senderId === "object" &&
            raw.replyTo.senderId !== null
              ? (raw.replyTo.senderId as PublicUser)
              : (raw.replyTo.senderId ?? null),
        }
      : undefined,
  };
}

export function formatLastSeen(date?: Date | string) {
  if (!date) return "Offline";
  const value = new Date(date);
  if (isToday(value)) return `Last seen ${format(value, "h:mm a")}`;
  if (isYesterday(value)) return "Last seen yesterday";
  return `Last seen ${format(value, "MMM d")}`;
}

export function isImageAttachment(type?: string, url?: string) {
  if (type?.startsWith("image/")) return true;
  return /\.(png|jpe?g|gif|webp|svg)$/i.test(url ?? "");
}

export function toPublicUser(user: User): PublicUser {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    username: user.username,
    avatar: user.avatar,
    isOnline: user.isOnline,
    lastSeenAt: user.lastSeenAt,
  };
}
