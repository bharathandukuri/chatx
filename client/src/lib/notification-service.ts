import type { PopulatedMessage } from "@/types/chat";
import { getAttachmentPreviewLabel } from "./attachment-utils.ts";
import { getUserDisplayName } from "./chat-utils.ts";
import {
  getNotificationSettings,
  type NotificationSettings,
} from "./notification-settings.ts";

export type NotificationPermissionState =
  | NotificationPermission
  | "unsupported";

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission !== "default") {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function requestNotificationPermissionIfEnabled(): Promise<NotificationPermissionState> {
  if (!getNotificationSettings().desktopNotifications) {
    return getNotificationPermission();
  }
  return requestNotificationPermission();
}

export function isTabHiddenOrUnfocused(
  doc: Pick<Document, "hidden"> & Partial<Pick<Document, "hasFocus">> | undefined =
    typeof document !== "undefined" ? document : undefined
): boolean {
  if (!doc) return false;
  if (doc.hidden) return true;
  if (typeof doc.hasFocus === "function") {
    return !doc.hasFocus();
  }
  return false;
}

export function shouldNotifyIncomingMessage(params: {
  message: Pick<PopulatedMessage, "conversationId" | "senderId">;
  currentUserId: string | null;
  mutedConversationIds: string[];
  settings: NotificationSettings;
  permission: NotificationPermissionState;
  tabHiddenOrUnfocused: boolean;
}): boolean {
  const {
    message,
    currentUserId,
    mutedConversationIds,
    settings,
    permission,
    tabHiddenOrUnfocused,
  } = params;

  if (!settings.desktopNotifications) return false;
  if (permission !== "granted") return false;
  if (!tabHiddenOrUnfocused) return false;
  if (currentUserId && message.senderId?._id === currentUserId) return false;
  if (mutedConversationIds.includes(message.conversationId)) return false;

  return true;
}

export function buildNotificationContent(
  message: Pick<PopulatedMessage, "senderId" | "text" | "attachments" | "isDeleted">,
  showPreviews: boolean
): { title: string; body: string } {
  if (!showPreviews) {
    return {
      title: "New Message",
      body: "You received a new message",
    };
  }

  const title = getUserDisplayName(message.senderId);
  const body = message.isDeleted
    ? "This message was deleted"
    : message.text?.trim() ||
      getAttachmentPreviewLabel(message.attachments) ||
      "Message";

  return { title, body };
}

export function notifyIncomingMessage(params: {
  message: PopulatedMessage;
  currentUserId: string | null;
  mutedConversationIds: string[];
  onOpenConversation: (conversationId: string) => void;
}): void {
  const settings = getNotificationSettings();
  const permission = getNotificationPermission();
  const tabHiddenOrUnfocused = isTabHiddenOrUnfocused();

  if (
    !shouldNotifyIncomingMessage({
      message: params.message,
      currentUserId: params.currentUserId,
      mutedConversationIds: params.mutedConversationIds,
      settings,
      permission,
      tabHiddenOrUnfocused,
    })
  ) {
    return;
  }

  const { title, body } = buildNotificationContent(
    params.message,
    settings.messagePreviews
  );

  try {
    const notification = new Notification(title, {
      body,
      tag: params.message.conversationId,
      requireInteraction: false,
    });

    notification.onclick = () => {
      window.focus();
      params.onOpenConversation(params.message.conversationId);
      notification.close();
    };
  } catch (err) {
    console.error("Failed to show Notification:", err);
  }
}
