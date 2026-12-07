import axios, { AxiosError } from "axios";
import { sendMessage } from "@/api/methods/messages";
import { showApiError } from "@/lib/api-error";
import {
  revokeBlobUrl,
  revokeMessageBlobUrls,
  stripMessageBlobUrls,
} from "@/lib/blob-urls";
import {
  buildOptimisticMessage,
  dedupeMessages,
  updateConversationLastMessagePreview,
} from "@/lib/message-utils";
import type { MessageWithStatus } from "@/types/chat";
import {
  deletePendingUpload,
  getPendingUpload,
  setPendingUpload,
} from "./messages-pending";
import type { MessagesSlice, SliceGet, SliceSet } from "./messages.slice";

export type MessagesSendActions = Pick<
  MessagesSlice,
  | "sendNewMessage"
  | "cancelMessageSend"
  | "retryMessageSend"
  | "removeLocalMessage"
  | "onUploadProgress"
>;

export const createMessagesSendSlice = (
  set: SliceSet,
  get: SliceGet
): MessagesSendActions => ({
  sendNewMessage: async (conversationId, input, sender, customLocalId) => {
    const abortController = new AbortController();
    const localId = customLocalId || crypto.randomUUID();
    const text = input.text?.trim();
    const optimisticUrls = input.files?.map((f) => URL.createObjectURL(f)) ?? [];

    setPendingUpload(localId, { conversationId, abortController, input, sender });

    const optimisticMessage = buildOptimisticMessage({
      conversationId,
      localId,
      text,
      input,
      optimisticUrls,
      sender,
    });

    set((state) => {
      const existing = state.messages[conversationId];
      const originalMessages = existing?.messages ?? [];
      const previousForLocalId = originalMessages.find(
        (m) => "localId" in m && m.localId === localId
      );
      if (previousForLocalId) revokeMessageBlobUrls(previousForLocalId);

      const nextMessages = previousForLocalId
        ? originalMessages.map((m) =>
            "localId" in m && m.localId === localId ? optimisticMessage : m
          )
        : [...originalMessages, optimisticMessage];

      return {
        messages: {
          ...state.messages,
          [conversationId]: {
            messages: dedupeMessages(nextMessages),
            isLoadingMore: existing?.isLoadingMore ?? false,
            hasMore: existing?.hasMore ?? false,
            nextCursor: existing?.nextCursor ?? null,
          },
        },
      };
    });

    try {
      const res = await sendMessage(
        conversationId,
        { text, replyTo: input.replyTo, files: input.files, localId },
        abortController.signal,
        (progressEvent) => {
          if (!progressEvent.total) return;
          const percentage = Math.round(
            (progressEvent.loaded * 90) / progressEvent.total
          );
          get().onUploadProgress({ localId, progress: percentage });
        }
      );

      for (const url of optimisticUrls) revokeBlobUrl(url);
      deletePendingUpload(localId);

      const realMessage = res.data?.message;
      if (!realMessage) return;

      set((state) => {
        const slice = state.messages[conversationId];
        return {
          conversations: updateConversationLastMessagePreview(
            state.conversations,
            conversationId,
            realMessage,
            false
          ),
          messages: slice
            ? {
                ...state.messages,
                [conversationId]: {
                  ...slice,
                  messages: dedupeMessages(
                    slice.messages.map((m) =>
                      "localId" in m && m.localId === localId
                        ? ({
                            ...realMessage,
                            localId,
                            status: "sent",
                          } as MessageWithStatus)
                        : m
                    )
                  ),
                },
              }
            : state.messages,
        };
      });
    } catch (err) {
      for (const url of optimisticUrls) revokeBlobUrl(url);

      if (
        abortController.signal.aborted ||
        axios.isCancel(err) ||
        (err instanceof AxiosError && err.code === "ERR_CANCELED")
      ) {
        deletePendingUpload(localId);
        get().removeLocalMessage(conversationId, localId);
        return;
      }

      set((state) => {
        const slice = state.messages[conversationId];
        if (!slice) return {};
        return {
          messages: {
            ...state.messages,
            [conversationId]: {
              ...slice,
              messages: slice.messages.map((m) =>
                "localId" in m && m.localId === localId
                  ? { ...stripMessageBlobUrls(m), status: "error" as const }
                  : m
              ),
            },
          },
        };
      });

      showApiError(err, "Failed to send message");
    }
  },

  cancelMessageSend: (_conversationId, localId) => {
    const entry = getPendingUpload(localId);
    if (entry) {
      entry.abortController.abort();
      deletePendingUpload(localId);
    }
  },

  retryMessageSend: async (conversationId, localId) => {
    const entry = getPendingUpload(localId);
    if (!entry) return;
    await get().sendNewMessage(conversationId, entry.input, entry.sender, localId);
  },

  removeLocalMessage: (conversationId, localId) => {
    deletePendingUpload(localId);
    set((state) => {
      const slice = state.messages[conversationId];
      if (!slice) return state;

      const nextMessages = slice.messages.filter((m) => {
        const isMatch =
          ("localId" in m && m.localId === localId) || m._id === localId;
        if (isMatch) revokeMessageBlobUrls(m);
        return !isMatch;
      });

      return {
        messages: {
          ...state.messages,
          [conversationId]: { ...slice, messages: nextMessages },
        },
      };
    });
  },

  onUploadProgress: (data) => {
    set((state) => {
      const updatedMessages = { ...state.messages };
      let found = false;

      for (const [convId, slice] of Object.entries(updatedMessages)) {
        if (slice.messages.some((m) => "localId" in m && m.localId === data.localId)) {
          updatedMessages[convId] = {
            ...slice,
            messages: slice.messages.map((m) => {
              if ("localId" in m && m.localId === data.localId) {
                const currentProgress =
                  "progress" in m && typeof m.progress === "number" ? m.progress : 0;
                return { ...m, progress: Math.max(currentProgress, data.progress) };
              }
              return m;
            }),
          };
          found = true;
          break;
        }
      }

      return found ? { messages: updatedMessages } : {};
    });
  },
});
