import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSocket } from "@/context/socket.context";
import { getChatPath } from "@/lib/chat-routes";
import { normalizeSocketMessage } from "@/lib/chat-utils";
import {
  notifyIncomingMessage,
  requestNotificationPermissionIfEnabled,
} from "@/lib/notification-service";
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
  const navigate = useNavigate();

  useEffect(() => {
    void requestNotificationPermissionIfEnabled();

    const onNewMessage = (raw: PopulatedMessage) => {
      const msg = normalizeSocketMessage(raw);
      const chatStore = useChatStore.getState();
      chatStore.onNewMessage(msg);

      notifyIncomingMessage({
        message: msg,
        currentUserId: chatStore.currentUserId,
        mutedConversationIds: chatStore.mutedConversationIds,
        onOpenConversation: (conversationId) => {
          navigate(getChatPath(conversationId));
        },
      });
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
        useChatStore.getState().onConversationRemoved(conversationId);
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
      if (
        store.activeConversationId &&
        !store.removedMemberGroupIds.includes(store.activeConversationId)
      ) {
        void store.refreshActiveConversation(store.activeConversationId);
      }
    };

    const onBrowserOffline = () => {
      hadDisconnect = true;
    };

    const onBrowserOnline = () => {
      hadDisconnect = true;
      if (socket.connected) {
        onConnect();
      }
    };

    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("connect", onConnect);
    window.addEventListener("offline", onBrowserOffline);
    window.addEventListener("online", onBrowserOnline);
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
      window.removeEventListener("offline", onBrowserOffline);
      window.removeEventListener("online", onBrowserOnline);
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
  }, [socket, navigate]);
}
