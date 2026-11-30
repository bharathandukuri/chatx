import { create } from "zustand";

type PresenceStore = {
  onlineUserIds: Set<string>;
  lastSeenByUser: Record<string, string>;
  typingByConversation: Record<string, Record<string, boolean>>;

  setPresenceSync: (payload: {
    onlineUserIds: string[];
    lastSeenByUser: Record<string, string>;
  }) => void;
  setUserOnline: (userId: string) => void;
  setUserOffline: (userId: string, lastSeenAt?: string | null) => void;
  setTyping: (
    conversationId: string,
    userId: string,
    isTyping: boolean
  ) => void;
  isOnline: (userId: string) => boolean;
  isTypingIn: (conversationId: string, userId: string) => boolean;
  clearConversationTyping: (conversationId: string) => void;
  reset: () => void;
};

export const usePresenceStore = create<PresenceStore>((set, get) => ({
  onlineUserIds: new Set(),
  lastSeenByUser: {},
  typingByConversation: {},

  setPresenceSync: ({ onlineUserIds, lastSeenByUser }) => {
    set({
      onlineUserIds: new Set(onlineUserIds),
      lastSeenByUser,
    });
  },

  setUserOnline: (userId) => {
    set((state) => {
      const next = new Set(state.onlineUserIds);
      next.add(userId);
      return { onlineUserIds: next };
    });
  },

  setUserOffline: (userId, lastSeenAt) => {
    set((state) => {
      const next = new Set(state.onlineUserIds);
      next.delete(userId);
      return {
        onlineUserIds: next,
        lastSeenByUser: lastSeenAt
          ? { ...state.lastSeenByUser, [userId]: lastSeenAt }
          : state.lastSeenByUser,
      };
    });
  },

  setTyping: (conversationId, userId, isTyping) => {
    set((state) => {
      const conv = { ...(state.typingByConversation[conversationId] ?? {}) };
      if (isTyping) {
        conv[userId] = true;
      } else {
        delete conv[userId];
      }
      return {
        typingByConversation: {
          ...state.typingByConversation,
          [conversationId]: conv,
        },
      };
    });
  },

  isOnline: (userId) => get().onlineUserIds.has(userId),

  isTypingIn: (conversationId, userId) =>
    !!get().typingByConversation[conversationId]?.[userId],

  clearConversationTyping: (conversationId) => {
    set((state) => {
      if (!(conversationId in state.typingByConversation)) return state;
      const next = { ...state.typingByConversation };
      delete next[conversationId];
      return { typingByConversation: next };
    });
  },

  reset: () => {
    set({
      onlineUserIds: new Set(),
      lastSeenByUser: {},
      typingByConversation: {},
    });
  },
}));
