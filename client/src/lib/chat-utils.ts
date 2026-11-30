import type { PopulatedConversation, PopulatedMessage } from "@/types/chat";
import type { PublicUser } from "@/types/user";
import type { User } from "@/types/user";
import type { FileDetails } from "@/types/file-details";
import { format, isToday, isYesterday } from "date-fns";

const RAW_BACKEND_URL = (import.meta.env.VITE_BACKEND_URL ?? "").replace(/\/+$/, "");

function resolveAssetOrigin(rawUrl: string): string {
  if (!rawUrl || rawUrl.startsWith("/")) {
    return "";
  }
  try {
    return new URL(rawUrl).origin;
  } catch {
    return "";
  }
}

const BACKEND_ORIGIN = resolveAssetOrigin(RAW_BACKEND_URL);

export function getFileUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^(https?:|blob:|data:)/i.test(url)) {
    return url;
  }
  const normalizedPath = url.startsWith("/") ? url : `/${url}`;
  return BACKEND_ORIGIN ? `${BACKEND_ORIGIN}${normalizedPath}` : normalizedPath;
}

export function getAvatarUrl(avatar?: FileDetails) {
  return getFileUrl(avatar?.url);
}

export function getInitials(name?: string) {
  if (!name) return "?";
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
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

  const others = conversation.participants.filter(
    (participant) => participant._id !== currentUserId
  );

  if (others.length === 0) {
    return "You";
  }

  return others.map((user) => user.name).join(", ");
}

export function getConversationPreview(
  conversation: PopulatedConversation,
  currentUserId?: string
) {
  const lastMessage = conversation.lastMessage;
  if (!lastMessage?.text) return "No messages yet";

  if (!lastMessage.senderId) {
    return conversation.isGroup
      ? `Deleted user: ${lastMessage.text}`
      : lastMessage.text;
  }

  const isOwn = lastMessage.senderId._id === currentUserId;
  const prefix = isOwn ? "You: " : "";
  return `${prefix}${lastMessage.text}`;
}

export function normalizeSocketMessage(raw: PopulatedMessage): PopulatedMessage {
  return {
    ...raw,
    conversationId: String(raw.conversationId),
    createdAt: new Date(raw.createdAt),
    updatedAt: new Date(raw.updatedAt),
    readBy: (raw.readBy ?? []).map((id) => String(id)),
    senderId:
      typeof raw.senderId === "object" && raw.senderId !== null
        ? (raw.senderId as PublicUser)
        : (raw.senderId ?? null),
    replyTo: raw.replyTo
      ? {
          ...raw.replyTo,
          conversationId: String(
            raw.replyTo.conversationId ?? raw.conversationId
          ),
          readBy: (raw.replyTo.readBy ?? []).map((id) => String(id)),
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
