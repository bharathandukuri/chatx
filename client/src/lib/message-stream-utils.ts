import { format, isSameDay } from "date-fns";
import { getAttachmentKind, getFileUrl } from "./attachment-utils.ts";
import type {
  MessageWithStatus,
  PopulatedMessage,
  UnreadDividerAnchor,
} from "../types/chat.ts";

export type StreamMessage = PopulatedMessage | MessageWithStatus;

export type MessageGroupPosition = "single" | "first" | "middle" | "last";

export type StreamTimelineEntry =
  | {
      kind: "date";
      id: string;
      label: string;
    }
  | {
      kind: "unread-divider";
      id: string;
      count: number;
    }
  | {
      kind: "system";
      id: string;
      text: string;
      createdAt: Date;
    }
  | {
      kind: "message";
      id: string;
      message: StreamMessage;
      groupPosition: MessageGroupPosition;
      showAvatar: boolean;
      showSender: boolean;
    };

export type TextSegment =
  | { kind: "text"; value: string }
  | { kind: "link"; href: string; label: string };

export interface LightboxMediaItem {
  id: string;
  messageId: string;
  kind: "image" | "video";
  url: string;
  name: string;
  size?: number;
}

const MESSAGE_GROUP_GAP_MS = 5 * 60 * 1000;
const HTTP_URL_PATTERN = /https?:\/\/[^\s<>"'`]+/gi;
const TRAILING_PUNCTUATION_PATTERN = /[.,!?;:]+$/;

export function formatMessageDateSeparator(
  date: Date | string,
  now: Date = new Date()
): string {
  const value = new Date(date);
  if (isSameDay(value, now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (isSameDay(value, yesterday)) return "Yesterday";
  return format(value, "MMM d, yyyy");
}

export function formatBubbleTimestamp(date: Date | string): string {
  return format(new Date(date), "h:mm a");
}

export function formatBubbleFullTimestamp(date: Date | string): string {
  return format(new Date(date), "MMM d, yyyy 'at' h:mm a");
}

export function formatAudioDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function isSystemMessage(message: StreamMessage): boolean {
  return Boolean(message.isSystem);
}

function getStableSenderId(message: StreamMessage): string | null {
  if (isSystemMessage(message)) return null;
  const sender = message.senderId;
  return sender?._id ? String(sender._id) : null;
}

function canGroupMessages(prev: StreamMessage, next: StreamMessage): boolean {
  if (isSystemMessage(prev) || isSystemMessage(next)) return false;
  if (prev.isDeleted || next.isDeleted) return false;

  const prevSender = getStableSenderId(prev);
  const nextSender = getStableSenderId(next);
  if (!prevSender || !nextSender || prevSender !== nextSender) return false;

  const prevDate = new Date(prev.createdAt);
  const nextDate = new Date(next.createdAt);
  if (!isSameDay(prevDate, nextDate)) return false;

  const delta = nextDate.getTime() - prevDate.getTime();
  return delta >= 0 && delta <= MESSAGE_GROUP_GAP_MS;
}

/**
 * Builds the flat message timeline with date pills, unread dividers, centered
 * system pills, and consecutive same-sender cluster positions.
 */
export function buildMessageStreamEntries(
  messages: StreamMessage[],
  options: {
    currentUserId: string;
    isGroup: boolean;
    unreadDivider?: UnreadDividerAnchor | null;
    now?: Date;
  }
): StreamTimelineEntry[] {
  const { currentUserId, isGroup, unreadDivider, now = new Date() } = options;
  const entries: StreamTimelineEntry[] = [];
  let prevDay: Date | null = null;

  for (let i = 0; i < messages.length; i += 1) {
    const msg = messages[i];
    const msgDate = new Date(msg.createdAt);

    if (!prevDay || !isSameDay(prevDay, msgDate)) {
      entries.push({
        kind: "date",
        id: `date-${format(msgDate, "yyyy-MM-dd")}`,
        label: formatMessageDateSeparator(msgDate, now),
      });
      prevDay = msgDate;
    }

    const showUnreadHere = Boolean(
      unreadDivider &&
        unreadDivider.count > 0 &&
        (msg._id === unreadDivider.firstUnreadId ||
          msg.localId === unreadDivider.firstUnreadId)
    );
    if (showUnreadHere && unreadDivider) {
      entries.push({
        kind: "unread-divider",
        id: `unread-${unreadDivider.firstUnreadId}`,
        count: unreadDivider.count,
      });
    }

    if (isSystemMessage(msg)) {
      entries.push({
        kind: "system",
        id: `sys-${msg.localId || msg._id}`,
        text: msg.text?.trim() || "Conversation updated",
        createdAt: msgDate,
      });
      continue;
    }

    const prevMsg = i > 0 ? messages[i - 1] : null;
    const nextMsg = i < messages.length - 1 ? messages[i + 1] : null;

    const prevGrouped =
      Boolean(prevMsg) &&
      !showUnreadHere &&
      canGroupMessages(prevMsg!, msg);

    const nextBreaksForUnread = Boolean(
      nextMsg &&
        unreadDivider &&
        unreadDivider.count > 0 &&
        (nextMsg._id === unreadDivider.firstUnreadId ||
          nextMsg.localId === unreadDivider.firstUnreadId)
    );
    const nextGrouped =
      Boolean(nextMsg) &&
      !nextBreaksForUnread &&
      canGroupMessages(msg, nextMsg!);

    let groupPosition: MessageGroupPosition = "single";
    if (prevGrouped && nextGrouped) {
      groupPosition = "middle";
    } else if (!prevGrouped && nextGrouped) {
      groupPosition = "first";
    } else if (prevGrouped && !nextGrouped) {
      groupPosition = "last";
    }

    const isOwn = Boolean(
      msg.senderId?._id && msg.senderId._id === currentUserId
    );
    const showSender =
      isGroup &&
      !isOwn &&
      (groupPosition === "single" || groupPosition === "first");
    const showAvatar =
      !isOwn &&
      (groupPosition === "single" || groupPosition === "last");

    entries.push({
      kind: "message",
      id: msg.localId || msg._id,
      message: msg,
      groupPosition,
      showAvatar,
      showSender,
    });
  }

  return entries;
}

/**
 * Splits message body text into safe plain-text and HTTP(S) link segments,
 * stripping trailing sentence punctuation and rejecting unsafe URI schemes.
 */
export function parseMessageTextSegments(text: string): TextSegment[] {
  if (!text) return [];
  const segments: TextSegment[] = [];
  let cursor = 0;
  const matcher = new RegExp(HTTP_URL_PATTERN.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = matcher.exec(text)) !== null) {
    const start = match.index;
    const rawCandidate = match[0];

    if (start > cursor) {
      segments.push({ kind: "text", value: text.slice(cursor, start) });
    }

    let cleaned = rawCandidate.replace(TRAILING_PUNCTUATION_PATTERN, "");
    while (cleaned.endsWith(")")) {
      const opens = (cleaned.match(/\(/g) ?? []).length;
      const closes = (cleaned.match(/\)/g) ?? []).length;
      if (closes > opens) {
        cleaned = cleaned.slice(0, -1);
      } else {
        break;
      }
    }
    cleaned = cleaned.replace(TRAILING_PUNCTUATION_PATTERN, "");

    let validHref: string | null = null;
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        validHref = parsed.href;
      }
    } catch {
      validHref = null;
    }

    if (validHref) {
      segments.push({ kind: "link", href: validHref, label: cleaned });
      const consumed = start + cleaned.length;
      cursor = consumed;
      matcher.lastIndex = consumed;
    } else {
      segments.push({ kind: "text", value: rawCandidate });
      cursor = start + rawCandidate.length;
    }
  }

  if (cursor < text.length) {
    segments.push({ kind: "text", value: text.slice(cursor) });
  }

  return segments;
}

/**
 * Builds a unique, stable attachment media ID shared between inline grids
 * and Lightbox indexing so duplicate keys never confuse React reconciliation.
 */
export function buildAttachmentMediaId(
  messageId: string,
  file: { key?: string; publicId?: string },
  index: number
): string {
  return `${messageId}-${index}-${file.key ?? file.publicId ?? "file"}`;
}

/**
 * Collects previewable image and video attachments across a message stream
 * for seamless prev/next lightbox browsing.
 */
export function collectConversationMedia(
  messages: StreamMessage[]
): LightboxMediaItem[] {
  const items: LightboxMediaItem[] = [];
  for (const msg of messages) {
    if (msg.isDeleted || !msg.attachments?.length) continue;
    const msgStatus = "status" in msg ? msg.status : "sent";
    if (msgStatus === "sending") continue;

    msg.attachments.forEach((file, idx) => {
      const kind = getAttachmentKind(file.type, file.url);
      if (kind !== "image" && kind !== "video") return;
      const url = getFileUrl(file.url);
      if (!url) return;
      items.push({
        id: buildAttachmentMediaId(msg._id, file, idx),
        messageId: msg._id,
        kind,
        url,
        name: file.name ?? (kind === "video" ? "Video" : "Image"),
        size: file.size,
      });
    });
  }
  return items;
}
