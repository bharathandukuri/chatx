import { reactToMessage } from "@/api/methods/messages";
import { showApiError } from "@/lib/api-error";
import { selectIncomingLiveAnnouncement } from "@/lib/live-announcer";
import {
  dedupeMessages,
  updateConversationLastMessagePreview,
  updateConversationPreviewOnDelete,
  updateConversationPreviewOnEdit,
} from "@/lib/message-utils";
import {
  applyIncomingReactionUpdate,
  createReactionOpRegistry,
  runOptimisticReactionMutation,
} from "@/lib/reaction-utils";
import type { MessagesSlice, SliceGet, SliceSet } from "./messages.slice";

export type MessagesEventActions = Pick<
  MessagesSlice,
  | "onNewMessage"
  | "onMessageEdited"
  | "onMessageDeleted"
  | "onMessageReacted"
  | "toggleMessageReaction"
>;

const reactionOpRegistry = createReactionOpRegistry();
const announcedLiveMessageIds = new Set<string>();

export function clearPendingReactionOps(): void {
  reactionOpRegistry.pending.clear();
  reactionOpRegistry.nextOpId = 0;
  announcedLiveMessageIds.clear();
}

export const createMessagesEventsSlice = (
  set: SliceSet,
  get: SliceGet
): MessagesEventActions => ({
  onNewMessage: (message) => {
    const conversationId = String(message.conversationId);

    if (!get().conversations.some((c) => c._id === conversationId)) {
      void get().fetchConversations();
    }

    const isActive = get().activeConversationId === conversationId;
    const currentUserId = get().currentUserId;
    const isSentByMe = Boolean(
      message.senderId?._id && message.senderId._id === currentUserId
    );

    set((state) => {
      const slice = state.messages[conversationId];
      const existingMessages = slice?.messages ?? [];
      const alreadyExists = existingMessages.some(
        (m) =>
          m._id === message._id ||
          Boolean(
            message.localId && "localId" in m && m.localId === message.localId
          )
      );
      const updatedMessages = alreadyExists
        ? existingMessages
        : dedupeMessages([...existingMessages, message]);

      const nextAnnouncement = selectIncomingLiveAnnouncement({
        message,
        conversationId,
        activeConversationId: state.activeConversationId,
        currentUserId: state.currentUserId,
        alreadyExistsInHistory: alreadyExists,
        announcedIds: announcedLiveMessageIds,
        prevSeq: state.liveIncomingAnnouncement?.seq ?? 0,
      });

      return {
        conversations: updateConversationLastMessagePreview(
          state.conversations,
          conversationId,
          message,
          !isActive && !isSentByMe && !alreadyExists
        ),
        messages: slice
          ? {
              ...state.messages,
              [conversationId]: { ...slice, messages: updatedMessages },
            }
          : state.messages,
        ...(nextAnnouncement ? { liveIncomingAnnouncement: nextAnnouncement } : {}),
      };
    });

    if (isActive && !isSentByMe) {
      get().markConversationRead(conversationId);
    }
  },

  onMessageEdited: (message) => {
    const conversationId = String(message.conversationId);
    set((state) => {
      const slice = state.messages[conversationId];
      const hasLastMessageMatch = state.conversations.some(
        (c) => c._id === conversationId && c.lastMessage?._id === message._id
      );
      if (!slice && !hasLastMessageMatch) return {};

      return {
        conversations: hasLastMessageMatch
          ? updateConversationPreviewOnEdit(
              state.conversations,
              conversationId,
              message
            )
          : state.conversations,
        messages: slice
          ? {
              ...state.messages,
              [conversationId]: {
                ...slice,
                messages: slice.messages.map((m) =>
                  m._id === message._id
                    ? {
                        ...m,
                        text: message.text,
                        isEdited: true,
                        updatedAt: message.updatedAt ?? m.updatedAt,
                      }
                    : m
                ),
              },
            }
          : state.messages,
      };
    });
  },

  onMessageDeleted: (message) => {
    const conversationId = String(message.conversationId);
    reactionOpRegistry.pending.delete(message._id);
    set((state) => {
      const slice = state.messages[conversationId];
      const hasLastMessageMatch = state.conversations.some(
        (c) => c._id === conversationId && c.lastMessage?._id === message._id
      );
      if (!slice && !hasLastMessageMatch) return {};

      return {
        conversations: hasLastMessageMatch
          ? updateConversationPreviewOnDelete(
              state.conversations,
              conversationId,
              message._id
            )
          : state.conversations,
        messages: slice
          ? {
              ...state.messages,
              [conversationId]: {
                ...slice,
                messages: slice.messages.map((m) =>
                  m._id === message._id
                    ? {
                        ...m,
                        isDeleted: true,
                        text: "",
                        attachments: [],
                        reactions: [],
                        updatedAt: message.updatedAt ?? m.updatedAt,
                      }
                    : m
                ),
              },
            }
          : state.messages,
      };
    });
  },

  onMessageReacted: (message) => {
    const conversationId = String(message.conversationId);
    set((state) => {
      const slice = state.messages[conversationId];
      const updatedSlice = applyIncomingReactionUpdate(
        slice,
        message,
        reactionOpRegistry
      );
      if (!updatedSlice) return {};
      return {
        messages: {
          ...state.messages,
          [conversationId]: updatedSlice,
        },
      };
    });
  },

  toggleMessageReaction: ({ conversationId, messageId, emoji, currentUser }) =>
    runOptimisticReactionMutation({
      registry: reactionOpRegistry,
      getSlice: () => get().messages[conversationId],
      updateSlice: (updater) =>
        set((state) => {
          const slice = state.messages[conversationId];
          if (!slice) return {};
          const next = updater(slice);
          if (!next) return {};
          return {
            messages: {
              ...state.messages,
              [conversationId]: next,
            },
          };
        }),
      messageId,
      emoji,
      currentUser,
      requestReact: reactToMessage,
      onError: showApiError,
    }),
});
