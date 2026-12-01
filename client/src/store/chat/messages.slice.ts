import type { StateCreator } from "zustand";
import type {
  ChatStore,
  ConversationMessages,
  MessageWithStatus,
  PopulatedMessage,
  PublicUser,
  SendMessageInput,
} from "@/types/chat";
import {
  getMessages,
  markMessagesRead,
  sendMessage,
} from "@/api/methods/messages";
import {
  revokeBlobUrl,
  revokeMessageBlobUrls,
  stripMessageBlobUrls,
} from "@/lib/blob-urls";
import {
  dedupeMessages,
  isMessageReadBy,
  mergeOlderMessages,
  mergeRefreshedMessages,
} from "@/lib/message-utils";
import { socket } from "@/lib/socket";
import { SocketEvent } from "@/lib/socket-events";
import { AxiosError } from "axios";
import { toast } from "sonner";

export interface MessagesSlice {
  messages: Record<string, ConversationMessages>;
  activeConversationId: string | null;
  currentUserId: string | null;

  setCurrentUserId: (id: string | null) => void;
  setActiveConversation: (conversationId: string | null) => Promise<void>;
  refreshActiveConversation: (conversationId: string) => Promise<void>;
  markConversationRead: (conversationId: string) => void;
  applyMessagesRead: (conversationId: string, readerId: string) => void;
  removeLocalMessage: (conversationId: string, localId: string) => void;
  sendNewMessage: (
    conversationId: string,
    input: SendMessageInput,
    sender: PublicUser,
    customLocalId?: string
  ) => Promise<void>;
  onUploadProgress: (data: { localId: string; progress: number }) => void;
  onNewMessage: (message: PopulatedMessage) => void;
  onMessageEdited: (message: PopulatedMessage) => void;
  onMessageDeleted: (message: PopulatedMessage) => void;
  onMessageReacted: (message: PopulatedMessage) => void;
}

function buildLoadMore(
  set: (fn: (s: ChatStore) => Partial<ChatStore>) => void,
  get: () => ChatStore,
  conversationId: string
) {
  return async (): Promise<number> => {
    const state = get();
    const slice = state.messages[conversationId];
    if (!slice || slice.isLoadingMore || !slice.hasMore) return 0;

    set((s) => ({
      messages: {
        ...s.messages,
        [conversationId]: { ...slice, isLoadingMore: true },
      },
    }));

    try {
      const moreRes = await getMessages(
        conversationId,
        slice.nextCursor ?? undefined
      );
      const older = moreRes.data?.messages ?? [];
      const nextCursor = moreRes.data?.nextCursor ?? null;

      set((s) => {
        const current = s.messages[conversationId];
        if (!current) return s;

        const merged = mergeOlderMessages(older, current.messages);

        return {
          messages: {
            ...s.messages,
            [conversationId]: {
              ...current,
              messages: merged,
              hasMore: !!nextCursor,
              nextCursor,
              isLoadingMore: false,
            },
          },
        };
      });

      return older.length;
    } catch (err) {
      set((s) => ({
        messages: {
          ...s.messages,
          [conversationId]: {
            ...get().messages[conversationId]!,
            isLoadingMore: false,
          },
        },
      }));
      console.error(err);
      return 0;
    }
  };
}

function createInitialSlice(
  set: (fn: (s: ChatStore) => Partial<ChatStore>) => void,
  get: () => ChatStore,
  conversationId: string,
  messages: PopulatedMessage[],
  nextCursor: string | null
): ConversationMessages {
  return {
    messages: dedupeMessages(messages),
    hasMore: !!nextCursor,
    nextCursor,
    isLoadingMore: false,
    loadMoreMessages: buildLoadMore(set, get, conversationId),
    isLoaded: true,
  };
}

export const createMessagesSlice: StateCreator<
  ChatStore,
  [],
  [],
  MessagesSlice
> = (set, get) => ({
  messages: {},
  activeConversationId: null,
  currentUserId: null,

  setCurrentUserId: (id) => set({ currentUserId: id }),

  setActiveConversation: async (conversationId) => {
    set({ activeConversationId: conversationId });
    if (!conversationId) return;

    // Clear unreadCount locally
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
      const res = await getMessages(conversationId);
      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: createInitialSlice(
            set,
            get,
            conversationId,
            res.data?.messages ?? [],
            res.data?.nextCursor ?? null
          ),
        },
      }));
      get().markConversationRead(conversationId);
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(err.response?.data.message ?? err.message);
      }
      console.error(err);
    }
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
              [conversationId]: createInitialSlice(
                set,
                get,
                conversationId,
                freshMessages,
                nextCursor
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

    if ((conv?.unreadCount ?? 0) === 0 && !hasUnreadInSlice) {
      return;
    }

    markMessagesRead(conversationId).catch(console.error);
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c._id === conversationId ? { ...c, unreadCount: 0 } : c
      ),
    }));
    if (currentUserId) {
      get().applyMessagesRead(conversationId, currentUserId);
    }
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
                  if (msg.senderId?._id && msg.senderId._id === readerId) {
                    return msg;
                  }
                  if (msg.readBy.includes(readerId)) return msg;
                  return { ...msg, readBy: [...msg.readBy, readerId] };
                }),
              },
            }
          : state.messages,
      };
    });
  },

  sendNewMessage: async (
    conversationId,
    input,
    sender,
    customLocalId?: string
  ) => {
    const abortController = new AbortController();

    const localId = customLocalId || crypto.randomUUID();
    const text = input.text?.trim();

    const optimisticUrls = input.files?.map((f) => URL.createObjectURL(f)) ?? [];

    const optimisticMessage: MessageWithStatus = {
      _id: localId,
      localId,
      conversationId,
      text,
      attachments: input.files?.map((f, index) => ({
        url: optimisticUrls[index],
        key: localId,
        createdAt: new Date(),
        type: f.type,
        name: f.name,
        size: f.size,
      })),
      senderId: sender,
      readBy: [],
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      replyTo: input.replyPreview,
      status: "sending",
      progress: 0,
      cancel() {
        abortController.abort();
      },
      retry: () => {
        void get().sendNewMessage(conversationId, input, sender, localId);
      },
    };

    set((state) => {
      const existing = state.messages[conversationId];
      const originalMessages = existing?.messages ?? [];

      const previousForLocalId = originalMessages.find(
        (m) => "localId" in m && m.localId === localId
      );
      if (previousForLocalId) {
        revokeMessageBlobUrls(previousForLocalId);
      }

      const messageExists = Boolean(previousForLocalId);
      const nextMessages = messageExists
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
            loadMoreMessages:
              existing?.loadMoreMessages ??
              buildLoadMore(set, get, conversationId),
          },
        },
      };
    });

    try {
      const res = await sendMessage(
        conversationId,
        {
          text,
          replyTo: input.replyTo,
          files: input.files,
          localId,
        },
        abortController.signal,
        (progressEvent) => {
          if (!progressEvent.total) return;

          const percentage = Math.round(
            (progressEvent.loaded * 90) / progressEvent.total
          );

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
                      ? { ...m, progress: percentage }
                      : m
                  ),
                },
              },
            };
          });
        }
      );

      for (const url of optimisticUrls) {
        revokeBlobUrl(url);
      }

      const realMessage = res.data?.message;
      if (!realMessage) return;

      set((state) => {
        const updatedConversations = state.conversations.map((c) =>
          c._id === conversationId ? { ...c, lastMessage: realMessage } : c
        );
        updatedConversations.sort(
          (a, b) =>
            new Date(b.lastMessage?.createdAt ?? 0).getTime() -
            new Date(a.lastMessage?.createdAt ?? 0).getTime()
        );

        const slice = state.messages[conversationId];
        return {
          conversations: updatedConversations,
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
      for (const url of optimisticUrls) {
        revokeBlobUrl(url);
      }

      if (err instanceof AxiosError && err.code === "ERR_CANCELED") {
        set((state) => {
          const slice = state.messages[conversationId];
          if (!slice) return {};
          return {
            messages: {
              ...state.messages,
              [conversationId]: {
                ...slice,
                messages: slice.messages.filter((m) => {
                  const isTarget = "localId" in m && m.localId === localId;
                  if (isTarget) revokeMessageBlobUrls(m);
                  return !isTarget;
                }),
              },
            },
          };
        });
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
                  ? {
                      ...stripMessageBlobUrls(m),
                      status: "error" as const,
                    }
                  : m
              ),
            },
          },
        };
      });

      if (err instanceof AxiosError) {
        toast.error(err.response?.data.message ?? err.message);
      } else {
        toast.error(
          err instanceof Error ? err.message : "Failed to send message"
        );
      }
    }
  },

  removeLocalMessage: (conversationId, localId) => {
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
          [conversationId]: {
            ...slice,
            messages: nextMessages,
          },
        },
      };
    });
  },

  onUploadProgress: (data) => {
    set((state) => {
      const updatedMessages = { ...state.messages };
      let found = false;

      for (const [convId, slice] of Object.entries(updatedMessages)) {
        const hasMsg = slice.messages.some(
          (m) => "localId" in m && m.localId === data.localId
        );
        if (hasMsg) {
          updatedMessages[convId] = {
            ...slice,
            messages: slice.messages.map((m) => {
              if ("localId" in m && m.localId === data.localId) {
                const currentProgress =
                  "progress" in m && typeof m.progress === "number"
                    ? m.progress
                    : 0;
                return {
                  ...m,
                  progress: Math.max(currentProgress, data.progress),
                };
              }
              return m;
            }),
          };
          found = true;
          break;
        }
      }

      if (!found) return {};
      return { messages: updatedMessages };
    });
  },

  onNewMessage: (message) => {
    const conversationId = String(message.conversationId);

    if (!get().conversations.some((c) => c._id === conversationId)) {
      void get().fetchConversations();
    }

    const isActive = get().activeConversationId === conversationId;
    const isSentByMe = Boolean(
      message.senderId?._id && message.senderId._id === get().currentUserId
    );

    set((state) => {
      const slice = state.messages[conversationId];
      const existingMessages = slice?.messages ?? [];
      const alreadyExists = existingMessages.some(
        (m) =>
          m._id === message._id ||
          Boolean(
            message.localId &&
              "localId" in m &&
              m.localId === message.localId
          )
      );
      const updatedMessages = alreadyExists
        ? existingMessages
        : dedupeMessages([...existingMessages, message]);

      const updatedConversations = state.conversations
        .map((c) => {
          if (c._id === conversationId) {
            const unreadCount =
              !isActive && !isSentByMe && !alreadyExists
                ? (c.unreadCount ?? 0) + 1
                : (c.unreadCount ?? 0);
            return { ...c, lastMessage: message, unreadCount };
          }
          return c;
        })
        .sort(
          (a, b) =>
            new Date(b.lastMessage?.createdAt ?? 0).getTime() -
            new Date(a.lastMessage?.createdAt ?? 0).getTime()
        );

      return {
        conversations: updatedConversations,
        messages: slice
          ? {
              ...state.messages,
              [conversationId]: { ...slice, messages: updatedMessages },
            }
          : state.messages,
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
          ? state.conversations.map((c) =>
              c._id === conversationId && c.lastMessage?._id === message._id
                ? {
                    ...c,
                    lastMessage: {
                      ...c.lastMessage,
                      text: message.text,
                      isEdited: true,
                    },
                  }
                : c
            )
          : state.conversations,
        messages: slice
          ? {
              ...state.messages,
              [conversationId]: {
                ...slice,
                messages: slice.messages.map((m) =>
                  m._id === message._id
                    ? { ...m, text: message.text, isEdited: true }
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
    set((state) => {
      const slice = state.messages[conversationId];
      const hasLastMessageMatch = state.conversations.some(
        (c) => c._id === conversationId && c.lastMessage?._id === message._id
      );
      if (!slice && !hasLastMessageMatch) return {};

      return {
        conversations: hasLastMessageMatch
          ? state.conversations.map((c) =>
              c._id === conversationId && c.lastMessage?._id === message._id
                ? {
                    ...c,
                    lastMessage: {
                      ...c.lastMessage,
                      isDeleted: true,
                      text: "",
                      attachments: [],
                    },
                  }
                : c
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
      if (!slice) return {};
      return {
        messages: {
          ...state.messages,
          [conversationId]: {
            ...slice,
            messages: slice.messages.map((m) =>
              m._id === message._id ? { ...m, reactions: message.reactions } : m
            ),
          },
        },
      };
    });
  },
});
