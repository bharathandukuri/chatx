import { type StateCreator } from "zustand";
import { type ChatStore, type PopulatedConversation } from "@/types/chat";
import {
  createGroup,
  createOrGetDm,
  getMyConversations,
} from "@/api/methods/conversation";
import { AxiosError } from "axios";
import { toast } from "sonner";

export interface ConversationsSlice {
  conversations: PopulatedConversation[];
  isLoadingConversations: boolean;
  mutedConversationIds: string[];
  fetchConversations: () => Promise<void>;
  createConversation: (name: string, participantIds: string[]) => Promise<void>;
  startDm: (participantId: string) => Promise<void>;
  onConversationUpdated: (conversation: PopulatedConversation) => void;
  setConversationArchived: (conversationId: string, archived: boolean) => void;
  removeConversationLocally: (conversationId: string) => void;
  toggleMuteConversation: (conversationId: string) => void;
}

export const createConversationsSlice: StateCreator<
  ChatStore,
  [],
  [],
  ConversationsSlice
> = (set, get) => ({
  conversations: [],
  isLoadingConversations: false,
  mutedConversationIds: (() => {
    try {
      return JSON.parse(localStorage.getItem("muted-conversations") || "[]");
    } catch {
      return [];
    }
  })(),

  fetchConversations: async () => {
    set({ isLoadingConversations: true });
    try {
      const res = await getMyConversations();
      set({ conversations: res.data?.conversations ?? [] });
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(err.response?.data.message ?? err.message);
      }
      console.error(err);
    } finally {
      set({ isLoadingConversations: false });
    }
  },

  createConversation: async (name, participantIds) => {
    try {
      const res = await createGroup({ name, participants: participantIds });
      const newConversation = res.data?.conversation;
      if (newConversation) {
        set((state) => ({
          conversations: [
            newConversation,
            ...state.conversations.filter((c) => c._id !== newConversation._id),
          ],
        }));
        get().setActiveConversation(newConversation._id);
      }
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(err.response?.data.message ?? err.message);
      }
    }
  },

  startDm: async (participantId) => {
    try {
      const res = await createOrGetDm(participantId);
      const conversation = res.data?.conversation;
      if (!conversation) return;

      set((state) => ({
        conversations: [
          conversation,
          ...state.conversations.filter((c) => c._id !== conversation._id),
        ],
      }));
      get().setActiveConversation(conversation._id);
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(err.response?.data.message ?? err.message);
      }
    }
  },

  onConversationUpdated: (conversation) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c._id === conversation._id ? { ...c, ...conversation } : c
      ),
    }));
  },

  setConversationArchived: (conversationId, archived) => {
    const userId = get().currentUserId;
    if (!userId) return;

    set((state) => ({
      conversations: state.conversations.map((c) => {
        if (c._id !== conversationId) return c;
        const current = c.archivedBy ?? [];
        const nextArchivedBy = archived
          ? current.includes(userId)
            ? current
            : [...current, userId]
          : current.filter((id) => id !== userId);
        return { ...c, archivedBy: nextArchivedBy };
      }),
    }));
  },

  removeConversationLocally: (conversationId) => {
    set((state) => ({
      conversations: state.conversations.filter(
        (c) => c._id !== conversationId
      ),
      activeConversationId:
        state.activeConversationId === conversationId
          ? null
          : state.activeConversationId,
    }));
  },

  toggleMuteConversation: (conversationId) => {
    set((state) => {
      const isMuted = state.mutedConversationIds.includes(conversationId);
      const updated = isMuted
        ? state.mutedConversationIds.filter((id) => id !== conversationId)
        : [...state.mutedConversationIds, conversationId];
      localStorage.setItem("muted-conversations", JSON.stringify(updated));
      return { mutedConversationIds: updated };
    });
  },
});
