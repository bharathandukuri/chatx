import assert from "node:assert/strict";
import test from "node:test";
import type { MessageWithStatus, PopulatedMessage, PublicUser } from "../types/chat.ts";
import { dedupeMessages, mergeOlderMessages, mergeRefreshedMessages } from "./message-utils.ts";

const alice: PublicUser = {
  _id: "user-alice",
  name: "Alice",
  email: "alice@example.com",
  username: "alice",
};

function makeMsg(
  id: string,
  text: string,
  overrides: Partial<PopulatedMessage> = {}
): PopulatedMessage {
  return {
    _id: id,
    conversationId: "conv-1",
    senderId: alice,
    text,
    readBy: [],
    isDeleted: false,
    localId: `loc-${id}`,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

test("mergeRefreshedMessages preserves loaded older history, updates edited/read recent items, keeps pending optimistic messages, and appends missed messages", () => {
  const older = makeMsg("m1", "Older message");
  const existingRecent = makeMsg("m2", "Original text");
  const pendingOptimistic: MessageWithStatus = {
    ...makeMsg("loc-pending", "Failed offline"),
    _id: "loc-pending",
    localId: "loc-pending",
    status: "error",
  };

  const editedRecent = makeMsg("m2", "Edited while offline", {
    isEdited: true,
    readBy: ["user-bob"],
  });
  const missedNew = makeMsg("m3", "Arrived while disconnected");

  const merged = mergeRefreshedMessages(
    mergeOlderMessages([older], [existingRecent, pendingOptimistic]),
    [editedRecent, missedNew]
  );

  assert.deepEqual(
    merged.map((m) => ({ id: m._id, text: m.text })),
    [
      { id: "m1", text: "Older message" },
      { id: "m2", text: "Edited while offline" },
      { id: "loc-pending", text: "Failed offline" },
      { id: "m3", text: "Arrived while disconnected" },
    ]
  );
  assert.equal((merged[1] as PopulatedMessage).isEdited, true);
  assert.deepEqual(merged[1].readBy, ["user-bob"]);
});

test("dedupeMessages keeps a single message entry when retrying or confirming with the same localId", () => {
  const failedAttempt: MessageWithStatus = {
    ...makeMsg("loc-retry-1", "Retry me"),
    _id: "loc-retry-1",
    localId: "loc-retry-1",
    status: "error",
  };
  const confirmedFromSocket = makeMsg("server-id-99", "Retry me", {
    localId: "loc-retry-1",
  });

  const deduplicated = dedupeMessages([failedAttempt, confirmedFromSocket]);
  assert.equal(deduplicated.length, 1);
  assert.equal(deduplicated[0]._id, "server-id-99");
  assert.equal((deduplicated[0] as PopulatedMessage).localId, "loc-retry-1");
});
