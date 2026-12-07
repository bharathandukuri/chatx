import type { PopulatedConversation } from '@/types/conversation';
import type { LiveAnnouncementEntry } from '@/lib/live-announcer';
import type {
  MessageReaction,
  PopulatedMessage,
  MessageWithStatus,
  SendMessageInput,
  MessageStatus,
} from '@/types/message';
import type { PublicUser } from '@/types/user';

export type {
  PublicUser,
  PopulatedConversation,
  MessageReaction,
  PopulatedMessage,
  MessageWithStatus,
  SendMessageInput,
  MessageStatus,
};

export type ConversationFilter = "all" | "unread" | "dm" | "groups" | "archived";

export type UnreadDividerAnchor = {
  firstUnreadId: string;
  count: number;
};

export type ConversationMessages = {
  messages: (PopulatedMessage | MessageWithStatus)[];
  isLoadingMore: boolean;
  hasMore: boolean;
  nextCursor: string | null;
  isLoaded?: boolean;
  loadMoreError?: string | null;
  unreadDivider?: UnreadDividerAnchor | null;
};

export interface ChatStore {
  conversations: PopulatedConversation[];
  isLoadingConversations: boolean;
  hasLoadedConversations: boolean;
  conversationsError: string | null;
  mutedConversationIds: string[];
  failedGroupAvatars: Record<string, File>;
  removedMemberGroupIds: string[];
  messages: Record<string, ConversationMessages>;
  messageLoadErrors: Record<string, string>;
  activeConversationId: string | null;
  liveIncomingAnnouncement: LiveAnnouncementEntry | null;

  currentUserId: string | null;
  setCurrentUserId: (id: string | null) => void;

  setActiveConversation: (id: string | null) => void;
  retryLoadMessages: (conversationId: string) => Promise<void>;
  refreshActiveConversation: (conversationId: string) => Promise<void>;
  loadMoreMessages: (conversationId: string) => Promise<number>;
  fetchConversations: () => Promise<void>;

  sendNewMessage: (
    conversationId: string,
    input: SendMessageInput,
    sender: PublicUser,
    localId?: string
  ) => Promise<void>;
  cancelMessageSend: (conversationId: string, localId: string) => void;
  retryMessageSend: (conversationId: string, localId: string) => Promise<void>;

  createConversation: (
    name: string,
    participantIds: string[],
    avatarFile?: File | null
  ) => Promise<PopulatedConversation | null>;
  retryGroupAvatarUpload: (conversationId: string) => Promise<boolean>;
  clearFailedGroupAvatar: (conversationId: string) => void;
  startDm: (participantId: string) => Promise<PopulatedConversation | null>;

  onNewMessage: (message: PopulatedMessage) => void;
  onUploadProgress: (data: { localId: string; progress: number }) => void;
  markConversationRead: (conversationId: string) => void;
  applyMessagesRead: (conversationId: string, readerId: string) => void;
  removeLocalMessage: (conversationId: string, localId: string) => void;
  onMessageEdited: (message: PopulatedMessage) => void;
  onMessageDeleted: (message: PopulatedMessage) => void;
  onMessageReacted: (message: PopulatedMessage) => void;
  toggleMessageReaction: (params: {
    conversationId: string;
    messageId: string;
    emoji: string;
    currentUser: PublicUser;
  }) => Promise<void>;
  onConversationCreated: (conversation: PopulatedConversation) => void;
  onConversationUpdated: (conversation: PopulatedConversation) => void;
  onConversationRemoved: (conversationId: string) => void;
  setConversationArchived: (conversationId: string, archived: boolean) => void;
  removeConversationLocally: (conversationId: string) => void;
  toggleMuteConversation: (conversationId: string) => void;
  revokeAllBlobUrls: () => void;
  reset: () => void;
}
