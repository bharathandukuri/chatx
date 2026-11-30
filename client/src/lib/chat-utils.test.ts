import assert from "node:assert/strict";
import test from "node:test";
import type { PopulatedConversation, PopulatedMessage, PublicUser } from "../types/chat.ts";
import {
  DELETED_USER_NAME,
  getConversationPreview,
  getConversationTitle,
  getOtherParticipant,
  getUserDisplayName,
  normalizeReadBy,
  normalizeSocketMessage,
} from "./chat-utils.ts";

const alice: PublicUser = {
  _id: "user-alice",
  name: "Alice",
  email: "alice@example.com",
  username: "alice",
};

const bob: PublicUser = {
  _id: "user-bob",
  name: "Bob",
  email: "bob@example.com",
  username: "bob",
};

test("getUserDisplayName returns 'Deleted user' for null, undefined, or blank names", () => {
  assert.equal(getUserDisplayName(null), DELETED_USER_NAME);
  assert.equal(getUserDisplayName(undefined), DELETED_USER_NAME);
  assert.equal(getUserDisplayName({ name: "   " }), DELETED_USER_NAME);
  assert.equal(getUserDisplayName(alice), "Alice");
});

test("getOtherParticipant ignores null elements in participants list", () => {
  assert.equal(getOtherParticipant([null, alice, bob], "user-alice")?._id, "user-bob");
  assert.equal(getOtherParticipant([alice, null], "user-alice"), undefined);
});

test("getConversationTitle handles null participants without crashing or blanking DM titles", () => {
  const deletedDm: PopulatedConversation = {
    _id: "conv-dm",
    isGroup: false,
    participants: [alice, null],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  assert.equal(getConversationTitle(deletedDm, "user-alice"), DELETED_USER_NAME);

  const namelessGroupWithNull: PopulatedConversation = {
    _id: "conv-grp",
    isGroup: true,
    participants: [alice, null, bob],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  assert.equal(getConversationTitle(namelessGroupWithNull, "user-alice"), "Bob");
});

test("getConversationPreview handles deleted senderId cleanly", () => {
  const conv: PopulatedConversation = {
    _id: "conv-1",
    isGroup: true,
    name: "Team",
    participants: [alice, bob],
    lastMessage: {
      _id: "msg-1",
      conversationId: "conv-1",
      senderId: null,
      text: "Historical note",
      readBy: [],
      isDeleted: false,
      localId: "loc-1",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  assert.equal(
    getConversationPreview(conv, "user-alice"),
    "Deleted user: Historical note"
  );
});

test("normalizeReadBy and normalizeSocketMessage safely handle nulls across sender, replyTo, reactions, and readBy", () => {
  assert.deepEqual(
    normalizeReadBy(["user-bob", null, { _id: "user-carol" }, undefined]),
    ["user-bob", "user-carol"]
  );

  const raw = {
    _id: "msg-2",
    conversationId: "conv-1",
    senderId: null,
    text: "Hello",
    readBy: ["user-bob", null as unknown as string],
    isDeleted: false,
    localId: "loc-2",
    reactions: [{ userId: null, emoji: "👍" }, { userId: alice, emoji: "❤️" }],
    replyTo: {
      _id: "msg-0",
      conversationId: "conv-1",
      senderId: null,
      text: "Parent",
      readBy: [null as unknown as string, "user-alice"],
      isDeleted: false,
      localId: "loc-0",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  } as unknown as PopulatedMessage;

  const normalized = normalizeSocketMessage(raw);
  assert.equal(normalized.senderId, null);
  assert.deepEqual(normalized.readBy, ["user-bob"]);
  assert.equal(normalized.replyTo?.senderId, null);
  assert.deepEqual(normalized.replyTo?.readBy, ["user-alice"]);
  assert.equal(normalized.reactions?.[0].userId, null);
  assert.equal(normalized.reactions?.[1].userId?._id, "user-alice");
});
