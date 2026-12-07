import assert from "node:assert/strict";
import test from "node:test";
import type { MessageWithStatus } from "../types/chat.ts";
import {
  isBlobUrl,
  revokeBlobUrl,
  revokeMessageBlobUrls,
  revokeSliceBlobUrls,
  stripMessageBlobUrls,
} from "./blob-urls.ts";

function makeAttachmentMessage(urls: string[]): MessageWithStatus {
  return {
    _id: "loc-1",
    localId: "loc-1",
    conversationId: "conv-1",
    senderId: null,
    readBy: [],
    isDeleted: false,
    status: "sending",
    createdAt: new Date(),
    updatedAt: new Date(),
    attachments: urls.map((url, idx) => ({
      url,
      key: `k-${idx}`,
      type: "image/png",
      name: `img-${idx}.png`,
      size: 100,
      createdAt: new Date(),
    })),
  };
}

test("revokeBlobUrl revokes only blob: URLs", () => {
  const revoked: string[] = [];
  revokeBlobUrl("blob:http://localhost/1", (u) => revoked.push(u));
  revokeBlobUrl("/uploads/images/abc.png", (u) => revoked.push(u));
  revokeBlobUrl("", (u) => revoked.push(u));
  revokeBlobUrl(null, (u) => revoked.push(u));

  assert.equal(isBlobUrl("blob:http://localhost/1"), true);
  assert.equal(isBlobUrl("/uploads/images/abc.png"), false);
  assert.deepEqual(revoked, ["blob:http://localhost/1"]);
});

test("stripMessageBlobUrls revokes all attachment blob URLs and clears only blob strings", () => {
  const revoked: string[] = [];
  const msg = makeAttachmentMessage([
    "blob:http://localhost/opt-1",
    "/uploads/images/persisted.png",
    "blob:http://localhost/opt-2",
  ]);

  const stripped = stripMessageBlobUrls(msg, (u) => revoked.push(u));
  assert.deepEqual(revoked, [
    "blob:http://localhost/opt-1",
    "blob:http://localhost/opt-2",
  ]);
  assert.deepEqual(
    stripped.attachments?.map((a) => a.url),
    ["", "/uploads/images/persisted.png", ""]
  );
});

test("revokeSliceBlobUrls cleans up remaining blob URLs across all conversations on unmount or reset", () => {
  const revoked: string[] = [];
  const msg1 = makeAttachmentMessage(["blob:http://localhost/c1"]);
  const msg2 = makeAttachmentMessage(["blob:http://localhost/c2"]);

  revokeSliceBlobUrls(
    {
      c1: { messages: [msg1] },
      c2: { messages: [msg2] },
    },
    (u) => revoked.push(u)
  );
  revokeMessageBlobUrls(null, (u) => revoked.push(u));

  assert.deepEqual(revoked, [
    "blob:http://localhost/c1",
    "blob:http://localhost/c2",
  ]);
});
