import assert from "node:assert/strict";
import test from "node:test";
import type { PopulatedConversation, PopulatedMessage, PublicUser } from "../types/chat.ts";
import {
  DELETED_USER_NAME,
  getAvatarFallbackStyle,
  getColorSlotIndex,
  getConversationPreview,
  getConversationTitle,
  getOtherParticipant,
  getSenderColorVar,
  getUserDisplayName,
  normalizeReadBy,
  normalizeSocketMessage,
  resolveAvatarData,
  resolveRenderableAvatarSrc,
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

  const photoConv: PopulatedConversation = {
    ...conv,
    lastMessage: {
      ...conv.lastMessage!,
      senderId: alice,
      text: undefined,
      attachments: [
        {
          url: "/uploads/images/photo.png",
          key: "images/photo.png",
          type: "image/png",
          name: "photo.png",
          size: 120,
          createdAt: new Date(),
        },
      ],
    },
  };
  assert.equal(getConversationPreview(photoConv, "user-alice"), "You: 📷 Photo");
  assert.equal(getConversationPreview(photoConv, "user-bob"), "📷 Photo");

  const videoConv: PopulatedConversation = {
    ...conv,
    lastMessage: {
      ...conv.lastMessage!,
      senderId: bob,
      text: "",
      attachments: [
        {
          url: "/uploads/videos/clip.mp4",
          key: "videos/clip.mp4",
          type: "video/mp4",
          name: "clip.mp4",
          size: 400,
          createdAt: new Date(),
        },
      ],
    },
  };
  assert.equal(getConversationPreview(videoConv, "user-alice"), "🎥 Video");

  const deletedConv: PopulatedConversation = {
    ...conv,
    lastMessage: {
      ...conv.lastMessage!,
      senderId: alice,
      text: "",
      isDeleted: true,
      attachments: [],
    },
  };
  assert.equal(
    getConversationPreview(deletedConv, "user-alice"),
    "This message was deleted"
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

test("resolveAvatarData handles null users, group overrides, and preview URLs safely", () => {
  assert.deepEqual(resolveAvatarData({ user: null }), {
    src: undefined,
    alt: DELETED_USER_NAME,
    initials: "?",
  });

  assert.deepEqual(
    resolveAvatarData({
      user: {
        name: "Alice Smith",
        avatar: {
          url: "/uploads/avatars/a.png",
          key: "avatars/a.png",
          type: "image/png",
          name: "a.png",
          size: 42,
          createdAt: new Date(),
        },
      },
    }),
    {
      src: "/uploads/avatars/a.png",
      alt: "Alice Smith",
      initials: "AS",
    }
  );

  assert.deepEqual(
    resolveAvatarData({
      user: alice,
      src: null,
      name: "Core Team",
    }),
    {
      src: undefined,
      alt: "Core Team",
      initials: "CT",
    }
  );
});

test("deterministic group sender and avatar token helpers handle valid seeds and deleted fallbacks", () => {
  const slotA = getColorSlotIndex("user-alice");
  const slotA2 = getColorSlotIndex("user-alice");
  assert.equal(slotA, slotA2);
  assert.ok(slotA >= 0 && slotA < 8);
  assert.equal(getColorSlotIndex(""), 0);

  assert.equal(getSenderColorVar("user-alice"), `var(--sender-${slotA})`);
  assert.equal(getSenderColorVar(null, "Alice"), `var(--sender-${getColorSlotIndex("Alice")})`);
  assert.equal(getSenderColorVar(null, null), "var(--muted-foreground)");
  assert.equal(getSenderColorVar(null, DELETED_USER_NAME), "var(--muted-foreground)");

  assert.deepEqual(getAvatarFallbackStyle({ seed: "user-alice" }), {
    backgroundColor: `var(--avatar-${slotA}-bg)`,
    color: `var(--avatar-${slotA}-fg)`,
  });
  assert.deepEqual(getAvatarFallbackStyle({ seed: null, isDeleted: true }), {
    backgroundColor: "var(--avatar-deleted-bg)",
    color: "var(--avatar-deleted-fg)",
  });
  assert.deepEqual(getAvatarFallbackStyle({ seed: DELETED_USER_NAME }), {
    backgroundColor: "var(--avatar-deleted-bg)",
    color: "var(--avatar-deleted-fg)",
  });
});

test("resolveRenderableAvatarSrc hides failed image URLs for initials fallback and accepts new URLs", () => {
  assert.equal(resolveRenderableAvatarSrc(undefined, null), undefined);
  assert.equal(resolveRenderableAvatarSrc("   ", null), undefined);
  assert.equal(
    resolveRenderableAvatarSrc("/uploads/broken.png", "/uploads/broken.png"),
    undefined
  );
  assert.equal(
    resolveRenderableAvatarSrc("/uploads/new.png", "/uploads/broken.png"),
    "/uploads/new.png"
  );
});
