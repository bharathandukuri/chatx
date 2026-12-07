import { getMessages, markMessagesRead } from "@/api/methods/messages";
import { getApiErrorMessage, showApiError } from "@/lib/api-error";
import {
  createInitialMessageSlice,
  isMessageReadBy,
  mergeOlderMessages,
  mergeRefreshedMessages,
} from "@/lib/message-utils";
import { socket } from "@/lib/socket";
import { SocketEvent } from "@/lib/socket-events";
import type { PopulatedMessage } from "@/types/chat";
import type { MessagesSlice, SliceGet, SliceSet } from "./messages.slice";

export type MessagesHistoryActions = Pick<
  MessagesSlice,
  | "setCurrentUserId"
  | "setActiveConversation"
  | "retryLoadMessages"
  | "refreshActiveConversation"
  | "loadMoreMessages"
  | "markConversationRead"
  | "applyMessagesRead"
>;

export const createMessagesHistorySlice = (
  set: SliceSet,
  get: SliceGet
): MessagesHistoryActions => ({
  setCurrentUserId: (id) => set({ currentUserId: id }),

  setActiveConversation: async (conversationId) => {
    const prevConversationId = get().activeConversationId;
    if (
      prevConversationId &&
      prevConversationId !== conversationId &&
      get().removedMemberGroupIds.includes(prevConversationId)
    ) {
      get().removeConversationLocally(prevConversationId);
    }

    set((state) => {
      if (!prevConversationId || prevConversationId === conversationId) {
        return { activeConversationId: conversationId };
      }
      const prevSlice = state.messages[prevConversationId];
      if (!prevSlice?.unreadDivider) {
        return { activeConversationId: conversationId };
      }
      return {
        activeConversationId: conversationId,
        messages: {
          ...state.messages,
          [prevConversationId]: { ...prevSlice, unreadDivider: null },
        },
      };
    });
    if (!conversationId) return;

    if (get().removedMemberGroupIds.includes(conversationId)) {
      return;
    }

    set((state) => ({
      conversations: state.conversations.map((c) =>
        c._id === conversationId ? { ...c, unreadCount: 0 } : c
      ),
    }));

    socket.emit(SocketEvent.CHAT_JOIN_CONVERSATION, { conversationId });

    const existing = get().messages[conversationId];
    if (existing?.isLoaded) {
      get().markConversationRead(conversationId);
      return;
    }

    try {
      set((state) => {
        if (!(conversationId in state.messageLoadErrors)) return state;
        const nextErrors = { ...state.messageLoadErrors };
        delete nextErrors[conversationId];
        return { messageLoadErrors: nextErrors };
      });
      const res = await getMessages(conversationId);
      const currentUserId = get().currentUserId ?? undefined;
      set((state) => {
        const nextErrors = { ...state.messageLoadErrors };
        delete nextErrors[conversationId];
        return {
          messageLoadErrors: nextErrors,
          messages: {
            ...state.messages,
            [conversationId]: createInitialMessageSlice(
              res.data?.messages ?? [],
              res.data?.nextCursor ?? null,
              currentUserId
            ),
          },
        };
      });
      get().markConversationRead(conversationId);
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to load messages");
      set((state) => ({
        messageLoadErrors: {
          ...state.messageLoadErrors,
          [conversationId]: msg,
        },
      }));
      showApiError(err, "Failed to load messages");
      console.error(err);
    }
  },

  retryLoadMessages: async (conversationId) => {
    set((state) => {
      const nextErrors = { ...state.messageLoadErrors };
      delete nextErrors[conversationId];
      return { messageLoadErrors: nextErrors };
    });
    await get().setActiveConversation(conversationId);
  },

  refreshActiveConversation: async (conversationId) => {
    try {
      const res = await getMessages(conversationId);
      const freshMessages = res.data?.messages ?? [];
      const nextCursor = res.data?.nextCursor ?? null;

      set((state) => {
        const current = state.messages[conversationId];
        if (!current) {
          return {
            messages: {
              ...state.messages,
              [conversationId]: createInitialMessageSlice(
                freshMessages,
                nextCursor,
                get().currentUserId ?? undefined
              ),
            },
          };
        }

        return {
          messages: {
            ...state.messages,
            [conversationId]: {
              ...current,
              messages: mergeRefreshedMessages(current.messages, freshMessages),
              isLoaded: true,
            },
          },
        };
      });

      if (get().activeConversationId === conversationId) {
        get().markConversationRead(conversationId);
      }
    } catch (err) {
      console.error("Failed to refresh conversation after reconnect:", err);
    }
  },

  loadMoreMessages: async (conversationId) => {
    const slice = get().messages[conversationId];
    if (!slice || slice.isLoadingMore || !slice.hasMore) return 0;

    set((s) => {
      const current = s.messages[conversationId];
      if (!current) return s;
      return {
        messages: {
          ...s.messages,
          [conversationId]: { ...current, isLoadingMore: true, loadMoreError: null },
        },
      };
    });

    try {
      const moreRes = await getMessages(conversationId, slice.nextCursor ?? undefined);
      const older = moreRes.data?.messages ?? [];
      const nextCursor = moreRes.data?.nextCursor ?? null;

      set((s) => {
        const current = s.messages[conversationId];
        if (!current) return s;
        return {
          messages: {
            ...s.messages,
            [conversationId]: {
              ...current,
              messages: mergeOlderMessages(older, current.messages),
              hasMore: !!nextCursor,
              nextCursor,
              isLoadingMore: false,
              loadMoreError: null,
            },
          },
        };
      });

      return older.length;
    } catch (err) {
      const msg = getApiErrorMessage(err, "Could not load older messages");
      set((s) => {
        const current = s.messages[conversationId];
        if (!current) return s;
        return {
          messages: {
            ...s.messages,
            [conversationId]: {
              ...current,
              isLoadingMore: false,
              loadMoreError: msg,
            },
          },
        };
      });
      console.error(err);
      return 0;
    }
  },

  markConversationRead: (conversationId) => {
    const state = get();
    const currentUserId = state.currentUserId;
    const conv = state.conversations.find((c) => c._id === conversationId);
    const slice = state.messages[conversationId];
    const hasUnreadInSlice = Boolean(
      currentUserId &&
        slice?.messages.some(
          (m) =>
            !m.isDeleted &&
            m.senderId?._id !== currentUserId &&
            !isMessageReadBy(m as PopulatedMessage, currentUserId)
        )
    );

    if ((conv?.unreadCount ?? 0) === 0 && !hasUnreadInSlice) return;

    markMessagesRead(conversationId).catch(console.error);
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c._id === conversationId ? { ...c, unreadCount: 0 } : c
      ),
    }));
    if (currentUserId) get().applyMessagesRead(conversationId, currentUserId);
  },

  applyMessagesRead: (conversationId, readerId) => {
    set((state) => {
      const isSelfReader =
        Boolean(state.currentUserId) && readerId === state.currentUserId;
      const slice = state.messages[conversationId];
      if (!slice && !isSelfReader) return state;

      return {
        conversations: isSelfReader
          ? state.conversations.map((c) =>
              c._id === conversationId && c.unreadCount !== 0
                ? { ...c, unreadCount: 0 }
                : c
            )
          : state.conversations,
        messages: slice
          ? {
              ...state.messages,
              [conversationId]: {
                ...slice,
                messages: slice.messages.map((msg) => {
                  if (msg.senderId?._id && msg.senderId._id === readerId) return msg;
                  if (msg.readBy.includes(readerId)) return msg;
                  return { ...msg, readBy: [...msg.readBy, readerId] };
                }),
              },
            }
          : state.messages,
      };
    });
  },
});
