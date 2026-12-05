import type {
  ConversationMessages,
  MessageWithStatus,
  PopulatedConversation,
  PopulatedMessage,
  PublicUser,
  SendMessageInput,
} from "@/types/chat";

export type ChatMessage = PopulatedMessage | MessageWithStatus;

export function dedupeMessages(messages: ChatMessage[]): ChatMessage[] {
  const seenId = new Set<string>();
  const seenLocalId = new Set<string>();
  const result: ChatMessage[] = [];

  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    const id = message._id;
    const localId = "localId" in message ? message.localId : undefined;

    if (id && seenId.has(id)) continue;
    if (localId && seenLocalId.has(localId)) continue;
    if (id && seenLocalId.has(id)) continue;
    if (localId && seenId.has(localId)) continue;

    if (id) seenId.add(id);
    if (localId) seenLocalId.add(localId);

    result.unshift(message);
  }

  return result;
}

export function mergeOlderMessages(
  older: PopulatedMessage[],
  current: ChatMessage[]
): ChatMessage[] {
  return dedupeMessages([...older, ...current]);
}

export function mergeRefreshedMessages(
  existing: ChatMessage[],
  freshRecent: PopulatedMessage[]
): ChatMessage[] {
  const freshById = new Map(freshRecent.map((m) => [m._id, m]));
  const existingIds = new Set(existing.map((m) => m._id));

  const updatedExisting = existing.map((m) => freshById.get(m._id) ?? m);
  const missedMessages = freshRecent.filter((m) => !existingIds.has(m._id));

  return dedupeMessages([...updatedExisting, ...missedMessages]);
}

export function isMessageReadBy(
  message: PopulatedMessage,
  userId: string
): boolean {
  if (!userId) return false;
  return (
    message.readBy?.some((id) => {
      if (id == null) return false;
      const idStr =
        typeof id === "object" && "_id" in id
          ? String((id as { _id: unknown })._id)
          : String(id);
      return idStr === userId;
    }) ?? false
  );
}

export function computeUnreadDividerAnchor(
  messages: ChatMessage[],
  currentUserId?: string
): { firstUnreadId: string; count: number } | null {
  if (!currentUserId) return null;

  let firstUnreadId: string | null = null;
  let count = 0;

  for (const msg of messages) {
    if (msg.isDeleted || msg.isSystem) continue;
    const senderId = msg.senderId?._id;
    if (!senderId || senderId === currentUserId) continue;
    if (isMessageReadBy(msg as PopulatedMessage, currentUserId)) continue;

    if (!firstUnreadId) {
      firstUnreadId = msg._id || msg.localId;
    }
    count += 1;
  }

  return firstUnreadId && count > 0 ? { firstUnreadId, count } : null;
}

export function createInitialMessageSlice(
  messages: PopulatedMessage[],
  nextCursor: string | null,
  currentUserId?: string
): ConversationMessages {
  const deduped = dedupeMessages(messages);
  return {
    messages: deduped,
    hasMore: !!nextCursor,
    nextCursor,
    isLoadingMore: false,
    isLoaded: true,
    unreadDivider: computeUnreadDividerAnchor(deduped, currentUserId),
  };
}

export function buildOptimisticMessage(params: {
  conversationId: string;
  localId: string;
  text?: string;
  input: SendMessageInput;
  optimisticUrls: string[];
  sender: PublicUser;
}): MessageWithStatus {
  const { conversationId, localId, text, input, optimisticUrls, sender } =
    params;

  return {
    _id: localId,
    localId,
    conversationId,
    text,
    attachments: input.files?.map((file, index) => ({
      url: optimisticUrls[index],
      key: `${localId}-${index}`,
      createdAt: new Date(),
      type: file.type,
      name: file.name,
      size: file.size,
    })),
    senderId: sender,
    readBy: [],
    isDeleted: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    replyTo: input.replyPreview,
    status: "sending",
    progress: 0,
  };
}

export function sortConversationsByLastMessage(
  conversations: PopulatedConversation[]
): PopulatedConversation[] {
  return [...conversations].sort(
    (a, b) =>
      new Date(b.lastMessage?.createdAt ?? 0).getTime() -
      new Date(a.lastMessage?.createdAt ?? 0).getTime()
  );
}

export function updateConversationLastMessagePreview(
  conversations: PopulatedConversation[],
  conversationId: string,
  message: PopulatedMessage,
  incrementUnread: boolean
): PopulatedConversation[] {
  const updated = conversations.map((c) => {
    if (c._id !== conversationId) return c;
    const unreadCount = incrementUnread
      ? (c.unreadCount ?? 0) + 1
      : (c.unreadCount ?? 0);
    return { ...c, lastMessage: message, unreadCount };
  });

  return sortConversationsByLastMessage(updated);
}

export function updateConversationPreviewOnEdit(
  conversations: PopulatedConversation[],
  conversationId: string,
  message: PopulatedMessage
): PopulatedConversation[] {
  return conversations.map((c) =>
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
  );
}

export function updateConversationPreviewOnDelete(
  conversations: PopulatedConversation[],
  conversationId: string,
  messageId: string
): PopulatedConversation[] {
  return conversations.map((c) =>
    c._id === conversationId && c.lastMessage?._id === messageId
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
  );
}
