import assert from "node:assert/strict";
import test from "node:test";
import {
  formatIncomingMessageAnnouncement,
  selectIncomingLiveAnnouncement,
} from "./live-announcer.ts";

const bob = { _id: "bob", name: "Bob Rivera", email: "b@x.com", isOnline: true };
const alice = { _id: "alice", name: "Alice Mercer", email: "a@x.com", isOnline: true };

test("formatIncomingMessageAnnouncement formats peer messages and ignores own/deleted/system", () => {
  assert.equal(
    formatIncomingMessageAnnouncement(
      { _id: "m1", senderId: alice, text: "My own msg", isDeleted: false },
      "alice"
    ),
    null
  );
  assert.equal(
    formatIncomingMessageAnnouncement(
      { _id: "m2", senderId: bob, text: "Alice added Carol", isDeleted: false, isSystem: true },
      "alice"
    ),
    null
  );
  assert.equal(
    formatIncomingMessageAnnouncement(
      { _id: "m3", senderId: bob, text: "", isDeleted: true },
      "alice"
    ),
    null
  );
  assert.equal(
    formatIncomingMessageAnnouncement(
      { _id: "m4", senderId: bob, text: "Hey   there!\nCheck this out", isDeleted: false },
      "alice"
    ),
    "New message from Bob Rivera: Hey there! Check this out"
  );
  assert.equal(
    formatIncomingMessageAnnouncement(
      {
        _id: "m5",
        senderId: bob,
        text: "",
        attachments: [{ url: "/uploads/images/1.png", type: "image/png" }],
        isDeleted: false,
      },
      "alice"
    ),
    "New message from Bob Rivera: sent a photo"
  );
});

test("selectIncomingLiveAnnouncement ignores history/inactive chats/duplicates and only announces new live peer msgs", () => {
  const seen = new Set<string>();

  // Inactive conversation -> never announces
  assert.equal(
    selectIncomingLiveAnnouncement({
      message: { _id: "m10", senderId: bob, text: "Ping", isDeleted: false },
      conversationId: "conv-other",
      activeConversationId: "conv-active",
      currentUserId: "alice",
      alreadyExistsInHistory: false,
      announcedIds: seen,
      prevSeq: 0,
    }),
    null
  );

  // Already in loaded history or reconnect catch-up -> never re-announces
  assert.equal(
    selectIncomingLiveAnnouncement({
      message: { _id: "m11", senderId: bob, text: "Older", isDeleted: false },
      conversationId: "conv-active",
      activeConversationId: "conv-active",
      currentUserId: "alice",
      alreadyExistsInHistory: true,
      announcedIds: seen,
      prevSeq: 0,
    }),
    null
  );

  // Fresh real-time peer message -> announced once
  const live1 = selectIncomingLiveAnnouncement({
    message: { _id: "m12", senderId: bob, text: "Live hello", isDeleted: false },
    conversationId: "conv-active",
    activeConversationId: "conv-active",
    currentUserId: "alice",
    alreadyExistsInHistory: false,
    announcedIds: seen,
    prevSeq: 0,
  });
  assert.deepEqual(live1, {
    id: "m12",
    text: "New message from Bob Rivera: Live hello",
    seq: 1,
  });

  // Replayed m12 -> suppressed cleanly
  assert.equal(
    selectIncomingLiveAnnouncement({
      message: { _id: "m12", senderId: bob, text: "Live hello", isDeleted: false },
      conversationId: "conv-active",
      activeConversationId: "conv-active",
      currentUserId: "alice",
      alreadyExistsInHistory: false,
      announcedIds: seen,
      prevSeq: 1,
    }),
    null
  );
});
