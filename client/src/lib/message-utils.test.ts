import assert from "node:assert/strict";
import test from "node:test";
import type {
  MessageWithStatus,
  PopulatedConversation,
  PopulatedMessage,
  PublicUser,
} from "../types/chat.ts";
import {
  buildOptimisticMessage,
  dedupeMessages,
  mergeOlderMessages,
  mergeRefreshedMessages,
  updateConversationLastMessagePreview,
  updateConversationPreviewOnDelete,
  updateConversationPreviewOnEdit,
} from "./message-utils.ts";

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

test("buildOptimisticMessage snapshots reply preview and file metadata", () => {
  const reply = makeMsg("m-parent", "Parent text");
  const fakeFile = { name: "doc.pdf", size: 4096, type: "application/pdf" } as File;

  const optimistic = buildOptimisticMessage({
    conversationId: "conv-1",
    localId: "loc-1",
    text: "See file",
    input: { text: "See file", files: [fakeFile], replyPreview: reply },
    optimisticUrls: ["blob:http://localhost/doc"],
    sender: alice,
  });

  assert.equal(optimistic._id, "loc-1");
  assert.equal(optimistic.status, "sending");
  assert.equal(optimistic.replyTo?._id, "m-parent");
  assert.equal(optimistic.attachments?.[0].url, "blob:http://localhost/doc");
  assert.equal(optimistic.attachments?.[0].name, "doc.pdf");
});

test("conversation lastMessage preview helpers handle new, edit, and delete events", () => {
  const initialMsg = makeMsg("m-1", "Hello", {
    createdAt: new Date("2026-01-01T10:00:00.000Z"),
  });
  const secondMsg = makeMsg("m-2", "Newer", {
    conversationId: "conv-2",
    createdAt: new Date("2026-01-01T11:00:00.000Z"),
  });

  const convs: PopulatedConversation[] = [
    {
      _id: "conv-1",
      isGroup: false,
      participants: [alice],
      lastMessage: initialMsg,
      unreadCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: "conv-2",
      isGroup: false,
      participants: [alice],
      unreadCount: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const afterNew = updateConversationLastMessagePreview(convs, "conv-2", secondMsg, true);
  assert.equal(afterNew[0]._id, "conv-2");
  assert.equal(afterNew[0].unreadCount, 2);

  const afterEdit = updateConversationPreviewOnEdit(
    afterNew,
    "conv-2",
    makeMsg("m-2", "Edited text", { conversationId: "conv-2" })
  );
  assert.equal(afterEdit[0].lastMessage?.text, "Edited text");
  assert.equal(afterEdit[0].lastMessage?.isEdited, true);

  const afterDelete = updateConversationPreviewOnDelete(afterEdit, "conv-2", "m-2");
  assert.equal(afterDelete[0].lastMessage?.isDeleted, true);
  assert.equal(afterDelete[0].lastMessage?.text, "");
});
