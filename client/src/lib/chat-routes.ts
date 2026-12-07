import type { PopulatedConversation } from "@/types/chat";

export const CHAT_BASE_PATH = "/chat";

export type ChatRouteState =
  | { status: "idle" }
  | { status: "loading"; conversationId: string }
  | { status: "ready"; conversation: PopulatedConversation }
  | { status: "not_found"; conversationId: string };

/**
 * Builds the canonical dashboard route path for either the conversation list
 * or a specific conversation thread.
 */
export function getChatPath(conversationId?: string | null): string {
  const trimmed = conversationId?.trim();
  if (!trimmed) return CHAT_BASE_PATH;
  return `${CHAT_BASE_PATH}/${encodeURIComponent(trimmed)}`;
}

/**
 * Derives whether the active `/chat` or `/chat/:conversationId` route should
 * show the empty state, a loading spinner, the matched thread, or a friendly
 * not-found fallback.
 */
export function resolveChatRouteState(options: {
  routeConversationId?: string;
  conversations: PopulatedConversation[];
  hasLoadedConversations: boolean;
  isLoadingConversations: boolean;
}): ChatRouteState {
  const {
    routeConversationId,
    conversations,
    hasLoadedConversations,
    isLoadingConversations,
  } = options;

  const trimmedId = routeConversationId?.trim();
  if (!trimmedId) {
    return { status: "idle" };
  }

  const matched = conversations.find((conv) => conv._id === trimmedId);
  if (matched) {
    return { status: "ready", conversation: matched };
  }

  if (!hasLoadedConversations || isLoadingConversations) {
    return { status: "loading", conversationId: trimmedId };
  }

  return { status: "not_found", conversationId: trimmedId };
}

/**
 * Adjusts the sidebar filter tab only when the active tab would otherwise hide
 * the conversation opened via URL or dialog.
 */
export function resolveTabForConversation<T extends string>(
  currentTab: T,
  conversation: Pick<PopulatedConversation, "isGroup">,
  allTab?: T
): T {
  const target = (conversation.isGroup ? "groups" : "dm") as T;
  if (allTab && currentTab === allTab) {
    return currentTab;
  }
  return target;
}
