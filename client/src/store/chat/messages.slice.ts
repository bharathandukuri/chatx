import type { StateCreator } from "zustand";
import type { LiveAnnouncementEntry } from "@/lib/live-announcer";
import type {
  ChatStore,
  ConversationMessages,
  PopulatedMessage,
  PublicUser,
  SendMessageInput,
} from "@/types/chat";
import { createMessagesEventsSlice } from "./messages-events.slice";
import { createMessagesHistorySlice } from "./messages-history.slice";
import { createMessagesSendSlice } from "./messages-send.slice";

export { clearPendingUploads } from "./messages-pending";

export interface MessagesSlice {
  messages: Record<string, ConversationMessages>;
  messageLoadErrors: Record<string, string>;
  activeConversationId: string | null;
  currentUserId: string | null;
  liveIncomingAnnouncement: LiveAnnouncementEntry | null;

  setCurrentUserId: (id: string | null) => void;
  setActiveConversation: (conversationId: string | null) => Promise<void>;
  retryLoadMessages: (conversationId: string) => Promise<void>;
  refreshActiveConversation: (conversationId: string) => Promise<void>;
  loadMoreMessages: (conversationId: string) => Promise<number>;
  markConversationRead: (conversationId: string) => void;
  applyMessagesRead: (conversationId: string, readerId: string) => void;
  removeLocalMessage: (conversationId: string, localId: string) => void;
  cancelMessageSend: (conversationId: string, localId: string) => void;
  retryMessageSend: (conversationId: string, localId: string) => Promise<void>;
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
  toggleMessageReaction: (params: {
    conversationId: string;
    messageId: string;
    emoji: string;
    currentUser: PublicUser;
  }) => Promise<void>;
}

export type SliceSet = Parameters<
  StateCreator<ChatStore, [], [], MessagesSlice>
>[0];
export type SliceGet = Parameters<
  StateCreator<ChatStore, [], [], MessagesSlice>
>[1];

export const createMessagesSlice: StateCreator<
  ChatStore,
  [],
  [],
  MessagesSlice
> = (set, get) => ({
  messages: {},
  messageLoadErrors: {},
  activeConversationId: null,
  currentUserId: null,
  liveIncomingAnnouncement: null,

  ...createMessagesHistorySlice(set, get),
  ...createMessagesSendSlice(set, get),
  ...createMessagesEventsSlice(set, get),
});
