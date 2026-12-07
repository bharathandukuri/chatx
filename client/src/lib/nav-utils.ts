import type { ConversationFilter, PopulatedConversation } from "@/types/chat";

export type ThemeMode = "light" | "dark" | "system";

export interface InboxBadgeSummary {
  count: number;
  unmutedUnread: number;
  totalUnread: number;
  mutedOnly: boolean;
  displayText: string;
  ariaLabel: string;
  navAriaLabel: string;
}

/**
 * Computes the single top-level Chats unread badge across all unarchived
 * conversations (DMs and groups), dimming when all unread chats are muted.
 */
export function computeInboxUnreadBadge(
  conversations: PopulatedConversation[],
  currentUserId: string,
  mutedIds: string[]
): InboxBadgeSummary {
  let unmutedUnread = 0;
  let totalUnread = 0;

  for (const conv of conversations) {
    if (currentUserId && conv.archivedBy?.includes(currentUserId)) continue;
    const unread = Math.max(0, conv.unreadCount ?? 0);
    if (unread === 0) continue;
    totalUnread += unread;
    if (!mutedIds.includes(conv._id)) {
      unmutedUnread += unread;
    }
  }

  const count = unmutedUnread > 0 ? unmutedUnread : totalUnread;
  const mutedOnly = unmutedUnread === 0 && totalUnread > 0;
  const displayText = count > 99 ? "99+" : count > 0 ? String(count) : "";
  const unit = count === 1 ? "unread chat" : "unread chats";
  const ariaLabel =
    count > 0 ? `${count} ${unit}${mutedOnly ? " (muted)" : ""}` : "";
  const navAriaLabel =
    count > 0
      ? `Chats (${count} ${unit}${mutedOnly ? ", muted" : ""})`
      : "Chats";

  return {
    count,
    unmutedUnread,
    totalUnread,
    mutedOnly,
    displayText,
    ariaLabel,
    navAriaLabel,
  };
}

export type AccountMenuNavItem = {
  id: "profile" | "settings";
  label: string;
  to: string;
};

export const ACCOUNT_MENU_ITEMS: readonly AccountMenuNavItem[] = [
  { id: "profile", label: "Profile", to: "/settings/profile" },
  { id: "settings", label: "Settings", to: "/settings" },
] as const;

export function formatInboxDocumentTitle(
  badge: Pick<InboxBadgeSummary, "count" | "displayText">,
  baseTitle = "ChatX"
): string {
  return badge.count > 0 && badge.displayText
    ? `(${badge.displayText}) ${baseTitle}`
    : baseTitle;
}

export const THEME_SEGMENT_OPTIONS: readonly {
  id: ThemeMode;
  label: string;
}[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
] as const;

export function normalizeThemeMode(value?: string): ThemeMode {
  if (value === "light" || value === "dark" || value === "system") {
    return value;
  }
  return "system";
}

export function getAccountMenuDisplay(
  user?: { name?: string | null; username?: string | null } | null
): { displayName: string; handle: string } {
  const displayName = user?.name?.trim() || "Account";
  const cleanHandle = user?.username?.trim().replace(/^@+/, "");
  return {
    displayName,
    handle: cleanHandle ? `@${cleanHandle}` : "@user",
  };
}

export type DashboardListEmptyMode =
  | "list"
  | "skeleton"
  | "desktop-no-conversations"
  | "mobile-no-conversations"
  | "no-results"
  | "filtered-empty";

export type DashboardMainEmptyMode = "no_conversations" | "no_selection";

/**
 * Decides empty-state rendering across desktop/mobile so onboarding CTAs are
 * not duplicated between list and main panes on desktop.
 */
export function getDashboardEmptyStatePlan(options: {
  totalConversations: number;
  filteredCount: number;
  isLoading: boolean;
  hasLoaded: boolean;
  filter: ConversationFilter;
  searchQuery: string;
  isDesktop: boolean;
}): {
  listMode: DashboardListEmptyMode;
  mainMode: DashboardMainEmptyMode;
} {
  const {
    totalConversations,
    filteredCount,
    isLoading,
    hasLoaded,
    searchQuery,
    isDesktop,
  } = options;

  const mainMode: DashboardMainEmptyMode =
    hasLoaded && totalConversations === 0 ? "no_conversations" : "no_selection";

  if (isLoading && (!hasLoaded || totalConversations === 0)) {
    return { listMode: "skeleton", mainMode };
  }

  if (totalConversations === 0) {
    return {
      listMode: isDesktop
        ? "desktop-no-conversations"
        : "mobile-no-conversations",
      mainMode,
    };
  }

  if (filteredCount > 0) {
    return { listMode: "list", mainMode };
  }

  if (searchQuery.trim().length > 0) {
    return { listMode: "no-results", mainMode };
  }

  return { listMode: "filtered-empty", mainMode };
}
