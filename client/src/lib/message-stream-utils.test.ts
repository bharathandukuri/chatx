import assert from "node:assert/strict";
import test from "node:test";
import type { PopulatedMessage, PublicUser } from "../types/chat.ts";
import {
  buildMessageStreamEntries,
  collectConversationMedia,
  formatAudioDuration,
  formatMessageDateSeparator,
  parseMessageTextSegments,
} from "./message-stream-utils.ts";

const alice: PublicUser = {
  _id: "u-alice",
  name: "Alice Mercer",
  email: "alice@example.com",
  username: "alice",
};

const bob: PublicUser = {
  _id: "u-bob",
  name: "Bob Rivera",
  email: "bob@example.com",
  username: "bob",
};

function makeMsg(
  id: string,
  sender: PublicUser | null,
  createdAtIso: string,
  overrides: Partial<PopulatedMessage> = {}
): PopulatedMessage {
  return {
    _id: id,
    localId: `loc-${id}`,
    conversationId: "conv-1",
    senderId: sender,
    text: `Msg ${id}`,
    readBy: [],
    isDeleted: false,
    createdAt: new Date(createdAtIso),
    updatedAt: new Date(createdAtIso),
    ...overrides,
  };
}

test("buildMessageStreamEntries inserts date pills, unread divider, system pills, and consecutive grouping", () => {
  const now = new Date(2026, 3, 10, 15, 0, 0);
  const messages = [
    makeMsg("m1", bob, new Date(2026, 3, 9, 10, 0, 0).toISOString()),
    makeMsg("m2", bob, new Date(2026, 3, 9, 10, 2, 0).toISOString()),
    makeMsg("m3", alice, new Date(2026, 3, 10, 14, 0, 0).toISOString()),
    makeMsg("sys1", null, new Date(2026, 3, 10, 14, 1, 0).toISOString(), {
      isSystem: true,
      text: "Carol joined the group",
    }),
    makeMsg("m4", bob, new Date(2026, 3, 10, 14, 10, 0).toISOString()),
    makeMsg("m5", bob, new Date(2026, 3, 10, 14, 11, 0).toISOString()),
    makeMsg("m6", bob, new Date(2026, 3, 10, 14, 19, 0).toISOString()),
  ];

  const entries = buildMessageStreamEntries(messages, {
    currentUserId: "u-alice",
    isGroup: true,
    unreadDivider: { firstUnreadId: "m4", count: 3 },
    now,
  });

  assert.deepEqual(
    entries.map((e) => e.kind),
    [
      "date",
      "message",
      "message",
      "date",
      "message",
      "system",
      "unread-divider",
      "message",
      "message",
      "message",
    ]
  );

  const dateYesterday = entries[0];
  assert.equal(dateYesterday.kind, "date");
  assert.equal(dateYesterday.label, "Yesterday");

  const m1 = entries[1];
  const m2 = entries[2];
  assert.equal(m1.kind, "message");
  assert.equal(m2.kind, "message");
  assert.equal(m1.groupPosition, "first");
  assert.equal(m1.showSender, true);
  assert.equal(m1.showAvatar, false);
  assert.equal(m2.groupPosition, "last");
  assert.equal(m2.showSender, false);
  assert.equal(m2.showAvatar, true);

  const unread = entries[6];
  assert.equal(unread.kind, "unread-divider");
  assert.equal(unread.count, 3);

  const m4 = entries[7];
  const m5 = entries[8];
  const m6 = entries[9];
  assert.equal(m4.kind === "message" && m4.groupPosition, "first");
  assert.equal(m5.kind === "message" && m5.groupPosition, "last");
  // Gap > 5 minutes starts a new single cluster
  assert.equal(m6.kind === "message" && m6.groupPosition, "single");
});

test("formatMessageDateSeparator formats Today, Yesterday, and calendar dates", () => {
  const now = new Date(2026, 3, 10, 12, 0, 0);
  assert.equal(formatMessageDateSeparator(new Date(2026, 3, 10, 9, 0, 0), now), "Today");
  assert.equal(
    formatMessageDateSeparator(new Date(2026, 3, 9, 21, 0, 0), now),
    "Yesterday"
  );
  assert.equal(
    formatMessageDateSeparator(new Date(2026, 2, 1, 12, 0, 0), now),
    "Mar 1, 2026"
  );
});

test("parseMessageTextSegments linkifies http/https cleanly, strips trailing punctuation, and ignores javascript links", () => {
  const segments = parseMessageTextSegments(
    "Check https://example.com/tokens, and (https://chatx.dev/docs_(v2)). Ignore javascript:alert(1)."
  );

  assert.deepEqual(segments, [
    { kind: "text", value: "Check " },
    {
      kind: "link",
      href: "https://example.com/tokens",
      label: "https://example.com/tokens",
    },
    { kind: "text", value: ", and (" },
    {
      kind: "link",
      href: "https://chatx.dev/docs_(v2)",
      label: "https://chatx.dev/docs_(v2)",
    },
    { kind: "text", value: "). Ignore javascript:alert(1)." },
  ]);
});

test("collectConversationMedia collects non-deleted sent images and videos and formats durations", () => {
  const msgs: PopulatedMessage[] = [
    makeMsg("m1", alice, "2026-04-10T10:00:00.000Z", {
      attachments: [
        { url: "/uploads/a.png", key: "k1", createdAt: new Date(), type: "image/png", name: "a.png", size: 100 },
        { url: "/uploads/doc.pdf", key: "k2", createdAt: new Date(), type: "application/pdf", name: "doc.pdf", size: 200 },
      ],
    }),
    makeMsg("m2", bob, "2026-04-10T10:01:00.000Z", {
      isDeleted: true,
      attachments: [
        { url: "/uploads/hidden.png", key: "k3", createdAt: new Date(), type: "image/png", name: "hidden.png" },
      ],
    }),
    makeMsg("m3", bob, "2026-04-10T10:02:00.000Z", {
      attachments: [
        { url: "/uploads/clip.mp4", key: "k4", createdAt: new Date(), type: "video/mp4", name: "clip.mp4", size: 5000 },
      ],
    }),
  ];

  const items = collectConversationMedia(msgs);
  assert.deepEqual(
    items.map((i) => ({ kind: i.kind, name: i.name })),
    [
      { kind: "image", name: "a.png" },
      { kind: "video", name: "clip.mp4" },
    ]
  );
  assert.equal(formatAudioDuration(65), "1:05");
  assert.equal(formatAudioDuration(NaN), "0:00");
});
