import { type StateCreator } from "zustand";
import { revokeMessageBlobUrls } from "@/lib/blob-urls";
import { type ChatStore, type PopulatedConversation } from "@/types/chat";
import {
  createGroup,
  createOrGetDm,
  editConversationDetails,
  getMyConversations,
} from "@/api/methods/conversation";
import { usePresenceStore } from "@/store/presence";
import { clearPendingUploads } from "./messages.slice";
import { showApiError } from "@/lib/api-error";

export interface ConversationsSlice {
  conversations: PopulatedConversation[];
  isLoadingConversations: boolean;
  hasLoadedConversations: boolean;
  mutedConversationIds: string[];
  fetchConversations: () => Promise<void>;
  createConversation: (
    name: string,
    participantIds: string[],
    avatarFile?: File | null
  ) => Promise<PopulatedConversation | null>;
  startDm: (participantId: string) => Promise<PopulatedConversation | null>;
  onConversationCreated: (conversation: PopulatedConversation) => void;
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
  hasLoadedConversations: false,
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
      showApiError(err, "Failed to load conversations");
      console.error(err);
    } finally {
      set({ isLoadingConversations: false, hasLoadedConversations: true });
    }
  },

  createConversation: async (name, participantIds, avatarFile) => {
    try {
      const res = await createGroup({ name, participants: participantIds });
      let newConversation = res.data?.conversation ?? null;
      if (!newConversation) return null;

      if (avatarFile) {
        try {
          const formData = new FormData();
          formData.append("name", newConversation.name || name);
          formData.append("groupAvatar", avatarFile);
          const updatedRes = await editConversationDetails(
            newConversation._id,
            formData
          );
          if (updatedRes.data?.conversation) {
            newConversation = updatedRes.data.conversation;
          }
        } catch (uploadErr) {
          showApiError(
            uploadErr,
            "Group created, but failed to upload group photo"
          );
        }
      }

      set((state) => ({
        conversations: [
          newConversation,
          ...state.conversations.filter((c) => c._id !== newConversation._id),
        ],
      }));
      return newConversation;
    } catch (err) {
      showApiError(err, "Failed to create group");
      return null;
    }
  },

  startDm: async (participantId) => {
    try {
      const res = await createOrGetDm(participantId);
      const conversation = res.data?.conversation ?? null;
      if (!conversation) return null;

      set((state) => ({
        conversations: [
          conversation,
          ...state.conversations.filter((c) => c._id !== conversation._id),
        ],
      }));
      return conversation;
    } catch (err) {
      showApiError(err, "Failed to start conversation");
      return null;
    }
  },

  onConversationCreated: (conversation) => {
    set((state) => ({
      conversations: [
        conversation,
        ...state.conversations.filter((c) => c._id !== conversation._id),
      ],
    }));
  },

  onConversationUpdated: (conversation) => {
    const currentUserId = get().currentUserId;
    if (
      currentUserId &&
      !conversation.participants?.some((p) => p?._id === currentUserId)
    ) {
      get().removeConversationLocally(conversation._id);
      return;
    }

    set((state) => {
      const exists = state.conversations.some((c) => c._id === conversation._id);
      return {
        conversations: exists
          ? state.conversations.map((c) =>
              c._id === conversation._id ? { ...c, ...conversation } : c
            )
          : [conversation, ...state.conversations],
      };
    });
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
    clearPendingUploads(conversationId);
    set((state) => {
      const removedSlice = state.messages[conversationId];
      if (removedSlice) {
        for (const msg of removedSlice.messages) {
          revokeMessageBlobUrls(msg);
        }
      }
      const nextMessages = { ...state.messages };
      delete nextMessages[conversationId];
      return {
        conversations: state.conversations.filter(
          (c) => c._id !== conversationId
        ),
        messages: nextMessages,
        activeConversationId:
          state.activeConversationId === conversationId
            ? null
            : state.activeConversationId,
      };
    });
    usePresenceStore.getState().clearConversationTyping(conversationId);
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
