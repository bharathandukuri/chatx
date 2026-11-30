import { useEffect } from "react";
import { useSocket } from "@/context/socket.context";
import { normalizeSocketMessage } from "@/lib/chat-utils";
import {
  SocketEvent,
  type MessagesReadPayload,
  type PresenceSyncPayload,
  type TypingPayload,
} from "@/lib/socket-events";
import { usePresenceStore } from "@/store/presence";
import { useChatStore } from "@/store/chat";
import type { PopulatedConversation, PopulatedMessage } from "@/types/chat";

export function useChatSocket() {
  const { socket } = useSocket();

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      const desktopNotifSetting = localStorage.getItem("desktop-notifications") !== "false";
      if (desktopNotifSetting && Notification.permission === "default") {
        Notification.requestPermission().catch(console.error);
      }
    }

    const onNewMessage = (raw: PopulatedMessage) => {
      const msg = normalizeSocketMessage(raw);
      useChatStore.getState().onNewMessage(msg);

      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        msg.senderId?._id !== useChatStore.getState().currentUserId
      ) {
        const desktopNotifSetting = localStorage.getItem("desktop-notifications") !== "false";
        if (desktopNotifSetting) {
          const isCurrentActive = useChatStore.getState().activeConversationId === msg.conversationId;
          const isPageVisible = !document.hidden;

          if (!isPageVisible || !isCurrentActive) {
            const mutedConversationIds = useChatStore.getState().mutedConversationIds;
            const isMuted = mutedConversationIds.includes(msg.conversationId);

            if (!isMuted) {
              const showPreviews = localStorage.getItem("message-previews") !== "false";
              const title = showPreviews
                ? (msg.senderId?.name ?? "Deleted user")
                : "New Message";
              const body = showPreviews
                ? (msg.text || (msg.attachments?.length ? "📎 Attachment" : "Message"))
                : "You received a new message";

              try {
                const notification = new Notification(title, {
                  body,
                  tag: msg.conversationId,
                  requireInteraction: false,
                });

                notification.onclick = () => {
                  window.focus();
                  useChatStore.getState().setActiveConversation(msg.conversationId);
                };
              } catch (err) {
                console.error("Failed to show Notification:", err);
              }
            }
          }
        }
      }
    };

    const onUploadProgress = (data: { localId: string; progress: number }) => {
      useChatStore.getState().onUploadProgress(data);
    };

    const onTyping = (payload: TypingPayload) => {
      usePresenceStore
        .getState()
        .setTyping(payload.conversationId, payload.userId, payload.isTyping);
    };

    const onMessagesRead = (payload: MessagesReadPayload) => {
      useChatStore
        .getState()
        .applyMessagesRead(payload.conversationId, payload.userId);
    };

    const onPresenceSync = (payload: PresenceSyncPayload) => {
      usePresenceStore.getState().setPresenceSync(payload);
    };

    const onPresenceOnline = ({ userId }: { userId: string }) => {
      usePresenceStore.getState().setUserOnline(userId);
    };

    const onPresenceOffline = ({
      userId,
      lastSeenAt,
    }: {
      userId: string;
      lastSeenAt?: string | null;
    }) => {
      usePresenceStore.getState().setUserOffline(userId, lastSeenAt);
    };

    const onMessageEdited = (raw: PopulatedMessage) => {
      useChatStore.getState().onMessageEdited(normalizeSocketMessage(raw));
    };

    const onMessageDeleted = (raw: PopulatedMessage) => {
      useChatStore.getState().onMessageDeleted(normalizeSocketMessage(raw));
    };

    const onMessageReacted = (raw: PopulatedMessage) => {
      useChatStore.getState().onMessageReacted(normalizeSocketMessage(raw));
    };

    const onConversationCreated = (raw: PopulatedConversation) => {
      useChatStore.getState().onConversationCreated(raw);
    };

    const onConversationUpdated = (raw: PopulatedConversation) => {
      useChatStore.getState().onConversationUpdated(raw);
    };

    const onConversationRemoved = ({ conversationId }: { conversationId: string }) => {
      if (conversationId) {
        useChatStore.getState().removeConversationLocally(conversationId);
      }
    };

    let hadDisconnect = false;

    const onDisconnect = () => {
      hadDisconnect = true;
    };

    const onConnectError = () => {
      hadDisconnect = true;
    };

    const onConnect = () => {
      if (!hadDisconnect) return;
      hadDisconnect = false;
      const store = useChatStore.getState();
      void store.fetchConversations();
      if (store.activeConversationId) {
        void store.refreshActiveConversation(store.activeConversationId);
      }
    };

    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("connect", onConnect);
    socket.on(SocketEvent.CHAT_NEW_MESSAGE, onNewMessage);
    socket.on(SocketEvent.CHAT_TYPING, onTyping);
    socket.on(SocketEvent.CHAT_MESSAGES_READ, onMessagesRead);
    socket.on(SocketEvent.PRESENCE_SYNC, onPresenceSync);
    socket.on(SocketEvent.PRESENCE_ONLINE, onPresenceOnline);
    socket.on(SocketEvent.PRESENCE_OFFLINE, onPresenceOffline);
    socket.on(SocketEvent.CHAT_UPLOAD_PROGRESS, onUploadProgress);
    socket.on(SocketEvent.CHAT_MESSAGE_EDITED, onMessageEdited);
    socket.on(SocketEvent.CHAT_MESSAGE_DELETED, onMessageDeleted);
    socket.on(SocketEvent.CHAT_MESSAGE_REACTED, onMessageReacted);
    socket.on(SocketEvent.CONVERSATION_CREATED, onConversationCreated);
    socket.on(SocketEvent.CONVERSATION_UPDATED, onConversationUpdated);
    socket.on(SocketEvent.CONVERSATION_REMOVED, onConversationRemoved);

    return () => {
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("connect", onConnect);
      socket.off(SocketEvent.CHAT_NEW_MESSAGE, onNewMessage);
      socket.off(SocketEvent.CHAT_TYPING, onTyping);
      socket.off(SocketEvent.CHAT_MESSAGES_READ, onMessagesRead);
      socket.off(SocketEvent.PRESENCE_SYNC, onPresenceSync);
      socket.off(SocketEvent.PRESENCE_ONLINE, onPresenceOnline);
      socket.off(SocketEvent.PRESENCE_OFFLINE, onPresenceOffline);
      socket.off(SocketEvent.CHAT_UPLOAD_PROGRESS, onUploadProgress);
      socket.off(SocketEvent.CHAT_MESSAGE_EDITED, onMessageEdited);
      socket.off(SocketEvent.CHAT_MESSAGE_DELETED, onMessageDeleted);
      socket.off(SocketEvent.CHAT_MESSAGE_REACTED, onMessageReacted);
      socket.off(SocketEvent.CONVERSATION_CREATED, onConversationCreated);
      socket.off(SocketEvent.CONVERSATION_UPDATED, onConversationUpdated);
      socket.off(SocketEvent.CONVERSATION_REMOVED, onConversationRemoved);
    };
  }, [socket]);
}
