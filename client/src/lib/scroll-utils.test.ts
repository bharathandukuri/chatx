import assert from "node:assert/strict";
import test from "node:test";
import type { PopulatedMessage, PublicUser } from "../types/chat.ts";
import {
  classifyTailAppend,
  computePreservedScrollTop,
  isNearBottom,
} from "./scroll-utils.ts";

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

function makeMsg(id: string, sender: PublicUser): PopulatedMessage {
  return {
    _id: id,
    conversationId: "conv-1",
    senderId: sender,
    text: id,
    readBy: [],
    isDeleted: false,
    localId: `loc-${id}`,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

test("isNearBottom checks scroll distance against threshold", () => {
  assert.equal(
    isNearBottom({ scrollHeight: 2000, scrollTop: 1450, clientHeight: 500 }),
    true
  );
  assert.equal(
    isNearBottom({ scrollHeight: 2000, scrollTop: 1000, clientHeight: 500 }),
    false
  );
});

test("computePreservedScrollTop preserves viewport offset after prepending older messages", () => {
  assert.equal(
    computePreservedScrollTop({
      prevScrollHeight: 1200,
      prevScrollTop: 40,
      nextScrollHeight: 2600,
    }),
    1440
  );
});

test("classifyTailAppend ignores prepends and deleted tails, counts peer appends, and flags own sends", () => {
  const m1 = makeMsg("m1", bob);
  const m2 = makeMsg("m2", bob);
  const m3 = makeMsg("m3", alice);

  // Prepended m0 before m1 -> tail key unchanged
  const m0 = makeMsg("m0", bob);
  assert.deepEqual(classifyTailAppend("loc-m1", [m0, m1], "user-alice"), {
    lastKey: "loc-m1",
    appendedPeerCount: 0,
    includesOwnSend: false,
  });

  // Peer message m2 arrives at bottom
  assert.deepEqual(classifyTailAppend("loc-m1", [m1, m2], "user-alice"), {
    lastKey: "loc-m2",
    appendedPeerCount: 1,
    includesOwnSend: false,
  });

  // Own send m3 arrives at bottom
  assert.deepEqual(classifyTailAppend("loc-m2", [m1, m2, m3], "user-alice"), {
    lastKey: "loc-m3",
    appendedPeerCount: 0,
    includesOwnSend: true,
  });

  // Tail removed cleanly -> never miscounts history as unread
  assert.deepEqual(classifyTailAppend("loc-deleted", [m1, m2], "user-alice"), {
    lastKey: "loc-m2",
    appendedPeerCount: 0,
    includesOwnSend: false,
  });
});
