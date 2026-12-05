import assert from "node:assert/strict";
import test from "node:test";
import type { PopulatedConversation } from "../types/chat.ts";
import {
  ACCOUNT_MENU_ITEMS,
  THEME_SEGMENT_OPTIONS,
  computeInboxUnreadBadge,
  formatInboxDocumentTitle,
  getAccountMenuDisplay,
  getDashboardEmptyStatePlan,
  normalizeThemeMode,
} from "./nav-utils.ts";

function makeConv(
  id: string,
  overrides: Partial<PopulatedConversation> = {}
): PopulatedConversation {
  return {
    _id: id,
    isGroup: false,
    participants: [],
    unreadCount: 0,
    archivedBy: [],
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

test("computeInboxUnreadBadge handles total, muted-only dimming, singular/plural labels, and 99+ cap", () => {
  const mixed: PopulatedConversation[] = [
    makeConv("dm-1", { unreadCount: 2 }),
    makeConv("grp-1", { isGroup: true, unreadCount: 1 }),
    makeConv("muted-1", { isGroup: true, unreadCount: 5 }),
    makeConv("arch-1", { unreadCount: 4, archivedBy: ["u-1"] }),
  ];

  const mixedBadge = computeInboxUnreadBadge(mixed, "u-1", ["muted-1"]);
  assert.equal(mixedBadge.count, 3);
  assert.equal(mixedBadge.mutedOnly, false);
  assert.equal(mixedBadge.displayText, "3");
  assert.equal(mixedBadge.ariaLabel, "3 unread chats");
  assert.equal(mixedBadge.navAriaLabel, "Chats (3 unread chats)");

  const mutedOnly = computeInboxUnreadBadge(
    [
      makeConv("dm-read", { unreadCount: 0 }),
      makeConv("muted-1", { isGroup: true, unreadCount: 1 }),
    ],
    "u-1",
    ["muted-1"]
  );
  assert.equal(mutedOnly.count, 1);
  assert.equal(mutedOnly.mutedOnly, true);
  assert.equal(mutedOnly.ariaLabel, "1 unread chat (muted)");
  assert.equal(mutedOnly.navAriaLabel, "Chats (1 unread chat, muted)");

  const capped = computeInboxUnreadBadge(
    [makeConv("dm-many", { unreadCount: 140 })],
    "u-1",
    []
  );
  assert.equal(capped.count, 140);
  assert.equal(capped.displayText, "99+");
});

test("account menu item specs, document title, and theme segment helpers omit email and validate theme modes", () => {
  assert.deepEqual(
    ACCOUNT_MENU_ITEMS.map((i) => ({ label: i.label, to: i.to })),
    [
      { label: "Profile", to: "/settings/profile" },
      { label: "Settings", to: "/settings" },
    ]
  );

  assert.equal(
    formatInboxDocumentTitle({ count: 0, displayText: "" }),
    "ChatX"
  );
  assert.equal(
    formatInboxDocumentTitle({ count: 4, displayText: "4" }),
    "(4) ChatX"
  );
  assert.equal(
    formatInboxDocumentTitle({ count: 140, displayText: "99+" }),
    "(99+) ChatX"
  );

  assert.deepEqual(
    THEME_SEGMENT_OPTIONS.map((o) => o.id),
    ["light", "dark", "system"]
  );
  assert.equal(normalizeThemeMode("dark"), "dark");
  assert.equal(normalizeThemeMode("invalid"), "system");

  assert.deepEqual(
    getAccountMenuDisplay({ name: "Alice Mercer", username: "alice" }),
    { displayName: "Alice Mercer", handle: "@alice" }
  );
});

test("getDashboardEmptyStatePlan avoids duplicate buttons on desktop while keeping mobile list CTAs", () => {
  const desktopEmpty = getDashboardEmptyStatePlan({
    totalConversations: 0,
    filteredCount: 0,
    isLoading: false,
    hasLoaded: true,
    filter: "all",
    searchQuery: "",
    isDesktop: true,
  });
  assert.equal(desktopEmpty.listMode, "desktop-no-conversations");
  assert.equal(desktopEmpty.mainMode, "no_conversations");

  const mobileEmpty = getDashboardEmptyStatePlan({
    totalConversations: 0,
    filteredCount: 0,
    isLoading: false,
    hasLoaded: true,
    filter: "all",
    searchQuery: "",
    isDesktop: false,
  });
  assert.equal(mobileEmpty.listMode, "mobile-no-conversations");

  const desktopNoneSelected = getDashboardEmptyStatePlan({
    totalConversations: 3,
    filteredCount: 3,
    isLoading: false,
    hasLoaded: true,
    filter: "all",
    searchQuery: "",
    isDesktop: true,
  });
  assert.equal(desktopNoneSelected.listMode, "list");
  assert.equal(desktopNoneSelected.mainMode, "no_selection");
});
