import { type StateCreator } from "zustand";
import { toast } from "sonner";
import { revokeMessageBlobUrls } from "@/lib/blob-urls";
import {
  executeCreateGroupWithOptionalAvatar,
  executeRetryGroupAvatarUpload,
} from "@/lib/group-avatar-retry";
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
  conversationsError: string | null;
  mutedConversationIds: string[];
  failedGroupAvatars: Record<string, File>;
  removedMemberGroupIds: string[];
  fetchConversations: () => Promise<void>;
  createConversation: (
    name: string,
    participantIds: string[],
    avatarFile?: File | null
  ) => Promise<PopulatedConversation | null>;
  retryGroupAvatarUpload: (conversationId: string) => Promise<boolean>;
  clearFailedGroupAvatar: (conversationId: string) => void;
  startDm: (participantId: string) => Promise<PopulatedConversation | null>;
  onConversationCreated: (conversation: PopulatedConversation) => void;
  onConversationUpdated: (conversation: PopulatedConversation) => void;
  onConversationRemoved: (conversationId: string) => void;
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
  conversationsError: null,
  mutedConversationIds: (() => {
    try {
      return JSON.parse(localStorage.getItem("muted-conversations") || "[]");
    } catch {
      return [];
    }
  })(),
  failedGroupAvatars: {},
  removedMemberGroupIds: [],

  fetchConversations: async () => {
    set({ isLoadingConversations: true, conversationsError: null });
    try {
      const res = await getMyConversations();
      set({ conversations: res.data?.conversations ?? [], conversationsError: null });
    } catch (err) {
      const msg =
        err instanceof Error && err.message ? err.message : "Failed to load conversations";
      set({ conversationsError: msg });
      showApiError(err, "Failed to load conversations");
      console.error(err);
    } finally {
      set({ isLoadingConversations: false, hasLoadedConversations: true });
    }
  },

  createConversation: async (name, participantIds, avatarFile) => {
    const result = await executeCreateGroupWithOptionalAvatar({
      name,
      participantIds,
      avatarFile,
      createGroupFn: createGroup,
      uploadGroupAvatarFn: editConversationDetails,
      onCreated: (conversation) => {
        set((state) => ({
          conversations: [
            conversation,
            ...state.conversations.filter((c) => c._id !== conversation._id),
          ],
        }));
      },
      setPendingRetryAvatar: (conversationId, file) => {
        set((state) => ({
          failedGroupAvatars: {
            ...state.failedGroupAvatars,
            [conversationId]: file,
          },
        }));
      },
      clearPendingRetryAvatar: (conversationId) => {
        get().clearFailedGroupAvatar(conversationId);
      },
      onCreateError: (err, fallback) => {
        showApiError(err, fallback);
      },
      onAvatarUploadFailed: (message) => {
        toast.error(message);
      },
    });
    return result.conversation;
  },

  retryGroupAvatarUpload: async (conversationId) => {
    const target = get().conversations.find((c) => c._id === conversationId);
    return executeRetryGroupAvatarUpload({
      conversationId,
      conversationName: target?.name,
      getPendingRetryAvatar: (id) => get().failedGroupAvatars[id],
      clearPendingRetryAvatar: (id) => get().clearFailedGroupAvatar(id),
      uploadGroupAvatarFn: editConversationDetails,
      onConversationUpdated: (conversation) => {
        get().onConversationUpdated(conversation);
      },
      onSuccess: (msg) => {
        toast.success(msg);
      },
      onError: (err, fallback) => {
        showApiError(err, fallback);
      },
    });
  },

  clearFailedGroupAvatar: (conversationId) => {
    set((state) => {
      if (!(conversationId in state.failedGroupAvatars)) return state;
      const next = { ...state.failedGroupAvatars };
      delete next[conversationId];
      return { failedGroupAvatars: next };
    });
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
      removedMemberGroupIds: state.removedMemberGroupIds.filter(
        (id) => id !== conversation._id
      ),
    }));
  },

  onConversationUpdated: (conversation) => {
    const currentUserId = get().currentUserId;
    const isParticipant =
      !currentUserId ||
      conversation.participants?.some((p) => p?._id === currentUserId);

    if (!isParticipant) {
      const isViewingActiveGroup =
        conversation.isGroup &&
        get().activeConversationId === conversation._id &&
        get().conversations.some((c) => c._id === conversation._id);

      if (!isViewingActiveGroup) {
        get().removeConversationLocally(conversation._id);
        return;
      }

      set((state) => ({
        conversations: state.conversations.map((c) =>
          c._id === conversation._id ? { ...c, ...conversation } : c
        ),
        removedMemberGroupIds: state.removedMemberGroupIds.includes(
          conversation._id
        )
          ? state.removedMemberGroupIds
          : [...state.removedMemberGroupIds, conversation._id],
      }));
      usePresenceStore.getState().clearConversationTyping(conversation._id);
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
        removedMemberGroupIds: state.removedMemberGroupIds.filter(
          (id) => id !== conversation._id
        ),
      };
    });
  },

  onConversationRemoved: (conversationId) => {
    if (
      get().activeConversationId === conversationId &&
      get().removedMemberGroupIds.includes(conversationId)
    ) {
      return;
    }
    get().removeConversationLocally(conversationId);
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
      const nextFailedAvatars = { ...state.failedGroupAvatars };
      delete nextFailedAvatars[conversationId];
      return {
        conversations: state.conversations.filter(
          (c) => c._id !== conversationId
        ),
        messages: nextMessages,
        failedGroupAvatars: nextFailedAvatars,
        removedMemberGroupIds: state.removedMemberGroupIds.filter(
          (id) => id !== conversationId
        ),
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
