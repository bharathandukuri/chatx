import assert from "node:assert/strict";
import test from "node:test";
import type { PopulatedMessage, PublicUser } from "../types/chat.ts";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  getNotificationSettings,
  NOTIFICATION_SETTINGS_STORAGE_KEY,
  updateNotificationSettings,
} from "./notification-settings.ts";
import {
  buildNotificationContent,
  buildTestNotificationContent,
  getNotificationPermissionMeta,
  isTabHiddenOrUnfocused,
  shouldNotifyIncomingMessage,
} from "./notification-service.ts";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, val: string) => {
      map.set(key, val);
    },
  };
}

const alice: PublicUser = {
  _id: "user-alice",
  name: "Alice",
  email: "alice@example.com",
  username: "alice",
};

const sampleMessage: PopulatedMessage = {
  _id: "m1",
  conversationId: "conv-1",
  senderId: alice,
  text: "Ping!",
  readBy: [],
  isDeleted: false,
  localId: "loc-1",
  createdAt: new Date(),
  updatedAt: new Date(),
};

test("notification settings helper defaults, migrates legacy keys, and persists updates", () => {
  const freshStorage = createMemoryStorage();
  assert.deepEqual(
    getNotificationSettings(freshStorage),
    DEFAULT_NOTIFICATION_SETTINGS
  );

  const migratedStorage = createMemoryStorage({
    "desktop-notifications": "true",
    "message-previews": "false",
  });
  assert.deepEqual(getNotificationSettings(migratedStorage), {
    desktopNotifications: true,
    messagePreviews: false,
  });
  assert.equal(
    migratedStorage.getItem(NOTIFICATION_SETTINGS_STORAGE_KEY),
    JSON.stringify({ desktopNotifications: true, messagePreviews: false })
  );

  const updated = updateNotificationSettings(
    { desktopNotifications: false },
    migratedStorage
  );
  assert.deepEqual(updated, {
    desktopNotifications: false,
    messagePreviews: false,
  });
});

test("shouldNotifyIncomingMessage requires hidden or unfocused tab, unmuted chat, peer sender, and enabled permission", () => {
  assert.equal(
    isTabHiddenOrUnfocused({ hidden: false, hasFocus: () => false }),
    true
  );
  assert.equal(
    isTabHiddenOrUnfocused({ hidden: false, hasFocus: () => true }),
    false
  );

  const base = {
    message: sampleMessage,
    currentUserId: "user-bob",
    mutedConversationIds: [] as string[],
    settings: { desktopNotifications: true, messagePreviews: true },
    permission: "granted" as const,
    tabHiddenOrUnfocused: true,
  };

  assert.equal(shouldNotifyIncomingMessage(base), true);
  assert.equal(
    shouldNotifyIncomingMessage({ ...base, tabHiddenOrUnfocused: false }),
    false
  );
  assert.equal(
    shouldNotifyIncomingMessage({ ...base, mutedConversationIds: ["conv-1"] }),
    false
  );
  assert.equal(
    shouldNotifyIncomingMessage({ ...base, currentUserId: "user-alice" }),
    false
  );
  assert.equal(
    shouldNotifyIncomingMessage({
      ...base,
      settings: { desktopNotifications: false, messagePreviews: true },
    }),
    false
  );
  assert.equal(
    shouldNotifyIncomingMessage({ ...base, permission: "denied" }),
    false
  );
});

test("buildNotificationContent respects preview preference and deleted/attachment/null fallbacks", () => {
  assert.deepEqual(buildNotificationContent(sampleMessage, true), {
    title: "Alice",
    body: "Ping!",
  });
  assert.deepEqual(buildNotificationContent(sampleMessage, false), {
    title: "New Message",
    body: "You received a new message",
  });
  assert.deepEqual(
    buildNotificationContent(
      {
        ...sampleMessage,
        senderId: null,
        text: undefined,
        attachments: [
          {
            url: "/uploads/images/p.png",
            key: "images/p.png",
            type: "image/png",
            name: "p.png",
            size: 100,
            createdAt: new Date(),
          },
        ],
      },
      true
    ),
    {
      title: "Deleted user",
      body: "📷 Photo",
    }
  );
});

test("buildTestNotificationContent and getNotificationPermissionMeta reflect permission states and preview preferences", () => {
  assert.deepEqual(buildTestNotificationContent(false), {
    title: "New Message",
    body: "You received a new message",
  });
  const withPreview = buildTestNotificationContent(true);
  assert.equal(withPreview.title, "ChatX");
  assert.ok(withPreview.body.length > 0);

  assert.equal(getNotificationPermissionMeta("default").canRequest, true);
  assert.equal(getNotificationPermissionMeta("granted").label, "Allowed");
  assert.equal(getNotificationPermissionMeta("denied").label, "Blocked");
  assert.ok(getNotificationPermissionMeta("denied").instructions);
  assert.equal(
    getNotificationPermissionMeta("unsupported").label,
    "Unsupported"
  );
});
