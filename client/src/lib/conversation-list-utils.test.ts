import assert from "node:assert/strict";
import test from "node:test";
import type {
  MessageWithStatus,
  PopulatedConversation,
  PopulatedMessage,
  PublicUser,
} from "../types/chat.ts";
import {
  computeConversationFilterCounts,
  filterConversations,
  getConversationPreviewMeta,
  getNextRovingConversationId,
} from "./conversation-list-utils.ts";

const alice: PublicUser = {
  _id: "u-alice",
  name: "Alice Mercer",
  email: "alice@chatx.local",
  username: "alice",
};

const bob: PublicUser = {
  _id: "u-bob",
  name: "Bob Rivera",
  email: "bob@chatx.local",
  username: "bob",
};

const carol: PublicUser = {
  _id: "u-carol",
  name: "Carol Chen",
  email: "carol@chatx.local",
  username: "carol",
};

function makeMessage(overrides: Partial<PopulatedMessage> = {}): PopulatedMessage {
  return {
    _id: "m-1",
    conversationId: "c-1",
    senderId: alice,
    text: "Hello",
    readBy: ["u-alice"],
    isDeleted: false,
    localId: "loc-1",
    createdAt: new Date("2026-01-01T10:00:00Z"),
    updatedAt: new Date("2026-01-01T10:00:00Z"),
    ...overrides,
  };
}

function makeConversation(
  overrides: Partial<PopulatedConversation> = {}
): PopulatedConversation {
  return {
    _id: "c-1",
    isGroup: false,
    participants: [alice, bob],
    unreadCount: 0,
    archivedBy: [],
    createdAt: new Date("2026-01-01T09:00:00Z"),
    updatedAt: new Date("2026-01-01T10:00:00Z"),
    ...overrides,
  };
}

test("computeConversationFilterCounts and filterConversations classify all, unread, dms, groups, archived, and search queries", () => {
  const conversations: PopulatedConversation[] = [
    makeConversation({ _id: "dm-read", participants: [alice, bob], unreadCount: 0 }),
    makeConversation({ _id: "dm-unread", participants: [alice, carol], unreadCount: 2 }),
    makeConversation({
      _id: "grp-unread",
      isGroup: true,
      name: "Design Squad",
      participants: [alice, bob, carol],
      unreadCount: 4,
    }),
    makeConversation({
      _id: "dm-archived",
      participants: [alice, bob],
      archivedBy: ["u-alice"],
      unreadCount: 1,
    }),
  ];

  const counts = computeConversationFilterCounts(conversations, "u-alice");
  assert.deepEqual(counts, {
    all: 3,
    unread: 2,
    dm: 2,
    groups: 1,
    archived: 1,
  });

  assert.deepEqual(
    filterConversations({ conversations, currentUserId: "u-alice", filter: "unread" }).map((c) => c._id),
    ["dm-unread", "grp-unread"]
  );
  assert.deepEqual(
    filterConversations({ conversations, currentUserId: "u-alice", filter: "archived" }).map((c) => c._id),
    ["dm-archived"]
  );
  assert.deepEqual(
    filterConversations({ conversations, currentUserId: "u-alice", filter: "all", searchQuery: "@carol" }).map((c) => c._id),
    ["dm-unread", "grp-unread"]
  );
});

test("getConversationPreviewMeta computes attachment icons and own-message tick statuses cleanly", () => {
  const ownSent = makeConversation({
    lastMessage: makeMessage({ senderId: alice, readBy: ["u-alice"], text: "Draft ready" }),
  });
  assert.deepEqual(getConversationPreviewMeta(ownSent, "u-alice"), {
    text: "Draft ready",
    senderPrefix: "",
    attachmentKind: null,
    attachmentCount: 0,
    isDeleted: false,
    isEmpty: false,
    ownTickStatus: "sent",
  });

  const ownReadWithFile = makeConversation({
    lastMessage: makeMessage({
      senderId: alice,
      readBy: ["u-alice", "u-bob"],
      text: "",
      attachments: [
        {
          url: "/uploads/docs/spec.pdf",
          key: "docs/spec.pdf",
          type: "application/pdf",
          name: "spec.pdf",
          size: 512,
          createdAt: new Date(),
        },
      ],
    }),
  });
  const readMeta = getConversationPreviewMeta(ownReadWithFile, "u-alice");
  assert.equal(readMeta.attachmentKind, "file");
  assert.equal(readMeta.text, "Attachment");
  assert.equal(readMeta.ownTickStatus, "read");

  const optimisticSending: MessageWithStatus = {
    ...makeMessage({ senderId: alice, text: "Uploading..." }),
    status: "sending",
  };
  assert.equal(
    getConversationPreviewMeta(ownSent, "u-alice", optimisticSending).ownTickStatus,
    "sending"
  );

  const peerGroupAudio = makeConversation({
    isGroup: true,
    name: "Core",
    lastMessage: makeMessage({
      senderId: bob,
      text: "",
      attachments: [
        {
          url: "/uploads/voice.wav",
          key: "voice.wav",
          type: "audio/wav",
          name: "voice.wav",
          size: 256,
          createdAt: new Date(),
        },
      ],
    }),
  });
  const groupMeta = getConversationPreviewMeta(peerGroupAudio, "u-alice");
  assert.equal(groupMeta.attachmentKind, "audio");
  assert.equal(groupMeta.senderPrefix, "Bob: ");
  assert.equal(groupMeta.ownTickStatus, null);
});

test("getNextRovingConversationId moves focus across ArrowDown, ArrowUp, Home, and End with wrapping", () => {
  const ids = ["c1", "c2", "c3"];
  assert.equal(getNextRovingConversationId({ ids, currentId: "c1", key: "ArrowDown" }), "c2");
  assert.equal(getNextRovingConversationId({ ids, currentId: "c3", key: "ArrowDown" }), "c1");
  assert.equal(getNextRovingConversationId({ ids, currentId: "c1", key: "ArrowUp" }), "c3");
  assert.equal(getNextRovingConversationId({ ids, currentId: "c2", key: "ArrowUp" }), "c1");
  assert.equal(getNextRovingConversationId({ ids, currentId: "c2", key: "Home" }), "c1");
  assert.equal(getNextRovingConversationId({ ids, currentId: "c2", key: "End" }), "c3");
  assert.equal(getNextRovingConversationId({ ids, currentId: "c2", key: "Enter" }), null);
  assert.equal(getNextRovingConversationId({ ids: [], currentId: null, key: "ArrowDown" }), null);
});
