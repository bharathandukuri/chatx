import assert from "node:assert/strict";
import test from "node:test";
import type { ConversationMessages, PopulatedMessage, PublicUser } from "../types/chat.ts";
import {
  registerEmojiLabelLookup,
  resetEmojiLookupForTests,
} from "./emoji-lookup.ts";
import {
  applyIncomingReactionUpdate,
  applyLocalReactionToggle,
  areReactionsEqual,
  createReactionOpRegistry,
  isStaleReactionUpdate,
  mergePendingReactionOverServer,
  runOptimisticReactionMutation,
  summarizeMessageReactions,
} from "./reaction-utils.ts";

const alice: PublicUser = {
  _id: "user-alice",
  name: "Alice Mercer",
  email: "alice@chatx.local",
  username: "alice",
  avatar: { url: "" },
};

const bob: PublicUser = {
  _id: "user-bob",
  name: "Bob Rivera",
  email: "bob@chatx.local",
  username: "bob",
  avatar: { url: "" },
};

const carol: PublicUser = {
  _id: "user-carol",
  name: "Carol Chen",
  email: "carol@chatx.local",
  username: "carol",
  avatar: { url: "" },
};

const dave: PublicUser = {
  _id: "user-dave",
  name: "Dave Kim",
  email: "dave@chatx.local",
  username: "dave",
  avatar: { url: "" },
};

function makeMsg(id: string, updatedAtIso: string, reactions: PopulatedMessage["reactions"] = []): PopulatedMessage {
  return {
    _id: id,
    localId: id,
    conversationId: "conv-1",
    senderId: bob,
    text: "Hello",
    readBy: [],
    isDeleted: false,
    reactions,
    createdAt: new Date("2026-12-05T10:00:00.000Z"),
    updatedAt: new Date(updatedAtIso),
  };
}

test("summarizeMessageReactions hides count for a single reaction and highlights own", () => {
  const singlePeer = summarizeMessageReactions(
    [{ userId: bob, emoji: "👍" }],
    alice._id
  );
  assert.equal(singlePeer.totalCount, 1);
  assert.equal(singlePeer.showCount, false);
  assert.equal(singlePeer.ownEmoji, null);
  assert.deepEqual(singlePeer.topEmojis, ["👍"]);
  assert.equal(
    singlePeer.ariaLabel,
    "Reactions: thumbs up 1. Open details"
  );

  const singleOwn = summarizeMessageReactions(
    [{ userId: alice, emoji: "❤️" }],
    alice._id
  );
  assert.equal(singleOwn.showCount, false);
  assert.equal(singleOwn.ownEmoji, "❤️");
  assert.equal(
    singleOwn.ariaLabel,
    "Reactions: heart 1. You reacted with heart. Open details"
  );
});

test("summarizeMessageReactions orders top 3 emojis by count, falls back to 'emoji' before data loads, and resolves loaded names", () => {
  resetEmojiLookupForTests();

  const reactionsBeforeLoad = [
    { userId: bob, emoji: "😂" },
    { userId: carol, emoji: "👍" },
    { userId: alice, emoji: "❤️" },
    { userId: dave, emoji: "👍" },
    { userId: null, emoji: "🔥" },
  ];

  const summary = summarizeMessageReactions(reactionsBeforeLoad, alice._id);

  assert.equal(summary.totalCount, 5);
  assert.equal(summary.showCount, true);
  assert.equal(summary.ownEmoji, "❤️");
  assert.deepEqual(summary.topEmojis, ["👍", "😂", "❤️"]);
  assert.equal(summary.groups.length, 4);
  assert.equal(summary.allEntries[0].isOwn, true);
  assert.equal(summary.allEntries[0].userId, alice._id);
  const deletedEntry = summary.allEntries.find((e) => e.emoji === "🔥");
  assert.equal(deletedEntry?.name, "Deleted user");
  assert.deepEqual(
    summary.tabs.map((t) => ({ id: t.id, count: t.count })),
    [
      { id: "all", count: 5 },
      { id: "👍", count: 2 },
      { id: "😂", count: 1 },
      { id: "❤️", count: 1 },
      { id: "🔥", count: 1 },
    ]
  );
  assert.equal(
    summary.ariaLabel,
    "Reactions: thumbs up 2, laughing 1, heart 1, emoji 1. You reacted with heart. Open details"
  );

  // Once Frimousse data finishes loading, non-quick emojis resolve synchronously
  registerEmojiLabelLookup((em) => (em === "🔥" ? "fire" : undefined));
  const summaryAfterLoad = summarizeMessageReactions(
    reactionsBeforeLoad,
    alice._id
  );
  assert.equal(
    summaryAfterLoad.ariaLabel,
    "Reactions: thumbs up 2, laughing 1, heart 1, fire 1. You reacted with heart. Open details"
  );

  resetEmojiLookupForTests();
});

test("applyLocalReactionToggle adds, replaces different emoji, and toggles off same emoji", () => {
  const added = applyLocalReactionToggle([], alice, "👍");
  assert.equal(added.length, 1);
  assert.equal(added[0].emoji, "👍");

  const withBob = [...added, { userId: bob, emoji: "😂" }];
  const replaced = applyLocalReactionToggle(withBob, alice, "❤️");
  assert.equal(replaced.length, 2);
  assert.deepEqual(
    replaced.map((r) => `${typeof r.userId === "object" ? r.userId?._id : r.userId}:${r.emoji}`),
    ["user-bob:😂", "user-alice:❤️"]
  );

  const toggledOff = applyLocalReactionToggle(replaced, alice, "❤️");
  assert.equal(toggledOff.length, 1);
  assert.equal(
    typeof toggledOff[0].userId === "object" ? toggledOff[0].userId?._id : toggledOff[0].userId,
    bob._id
  );
});

test("optimistic mutation applies immediately, reconciles server response, and rolls back cleanly on error", async () => {
  const sibling = makeMsg("m-0", "2026-12-05T10:00:00.000Z");
  const target = makeMsg("m-1", "2026-12-05T10:00:01.000Z", [
    { userId: bob, emoji: "👍" },
  ]);
  let slice: ConversationMessages = {
    messages: [sibling, target],
    hasMore: false,
    nextCursor: null,
    isLoadingMore: false,
    isLoaded: true,
    unreadDivider: null,
  };
  const registry = createReactionOpRegistry();
  const errors: string[] = [];

  // 1. Optimistic add then rollback on failure
  await runOptimisticReactionMutation({
    registry,
    getSlice: () => slice,
    updateSlice: (updater) => {
      const next = updater(slice);
      if (next) slice = next;
      // Check optimistic intermediate before error resolves
    },
    messageId: "m-1",
    emoji: "❤️",
    currentUser: alice,
    requestReact: async () => {
      // During flight, sibling keeps exact object reference and m-1 already shows optimistic ❤️
      assert.equal(slice.messages[0], sibling);
      assert.equal(slice.messages[1].reactions?.length, 2);
      throw new Error("Network offline");
    },
    onError: (_err, fallback) => {
      errors.push(fallback);
    },
  });

  assert.deepEqual(errors, ["Failed to update reaction"]);
  assert.equal(slice.messages[0], sibling);
  assert.deepEqual(slice.messages[1].reactions, [{ userId: bob, emoji: "👍" }]);

  // 2. Rapid double tap: tap 👍 then tap ❤️ while first is pending; stale first response ignored!
  let resolveFirst!: (val: { data?: { message?: PopulatedMessage } }) => void;
  let resolveSecond!: (val: { data?: { message?: PopulatedMessage } }) => void;
  let callIndex = 0;

  const p1 = runOptimisticReactionMutation({
    registry,
    getSlice: () => slice,
    updateSlice: (updater) => {
      const next = updater(slice);
      if (next) slice = next;
    },
    messageId: "m-1",
    emoji: "👍",
    currentUser: alice,
    requestReact: () =>
      new Promise((res) => {
        callIndex += 1;
        if (callIndex === 1) resolveFirst = res;
      }),
    onError: (_err, fallback) => errors.push(fallback),
  });

  // Immediately tap ❤️ before first resolves
  const p2 = runOptimisticReactionMutation({
    registry,
    getSlice: () => slice,
    updateSlice: (updater) => {
      const next = updater(slice);
      if (next) slice = next;
    },
    messageId: "m-1",
    emoji: "❤️",
    currentUser: alice,
    requestReact: () =>
      new Promise((res) => {
        resolveSecond = res;
      }),
    onError: (_err, fallback) => errors.push(fallback),
  });

  // Optimistic state now reflects ❤️ (not 👍)
  assert.equal(slice.messages[1].reactions?.find((r) => (r.userId as PublicUser)?._id === alice._id)?.emoji, "❤️");

  // Second finishes first with authoritative server payload, then late first response resolves with 👍
  resolveSecond({
    data: {
      message: makeMsg("m-1", "2026-12-05T10:00:05.000Z", [
        { userId: bob, emoji: "👍" },
        { userId: alice, emoji: "❤️" },
      ]),
    },
  });
  await p2;

  resolveFirst({
    data: {
      message: makeMsg("m-1", "2026-12-05T10:00:04.000Z", [
        { userId: bob, emoji: "👍" },
        { userId: alice, emoji: "👍" },
      ]),
    },
  });
  await p1;

  // State stays authoritative ❤️ and rejects stale 👍
  assert.equal(slice.messages[1].reactions?.find((r) => (r.userId as PublicUser)?._id === alice._id)?.emoji, "❤️");

  // Out-of-order socket event from earlier timestamp is ignored
  const staleResult = applyIncomingReactionUpdate(
    slice,
    makeMsg("m-1", "2026-12-05T10:00:03.000Z", []),
    registry
  );
  assert.equal(staleResult, null);

  // Duplicate socket echo returns null (no redundant re-render)
  const echoResult = applyIncomingReactionUpdate(
    slice,
    makeMsg("m-1", "2026-12-05T10:00:05.000Z", [
      { userId: bob, emoji: "👍" },
      { userId: alice, emoji: "❤️" },
    ]),
    registry
  );
  assert.equal(echoResult, null);
  assert.equal(isStaleReactionUpdate(makeMsg("m-1", "2026-12-05T10:00:05.000Z"), makeMsg("m-1", "2026-12-05T10:00:04.000Z")), true);
  assert.equal(areReactionsEqual([{ userId: bob, emoji: "👍" }], [{ userId: bob, emoji: "👍" }]), true);
  assert.equal(
    mergePendingReactionOverServer([{ userId: bob, emoji: "🎉" }], alice, "😂").length,
    2
  );
});
