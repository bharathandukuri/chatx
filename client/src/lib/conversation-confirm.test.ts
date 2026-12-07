import assert from "node:assert/strict";
import test from "node:test";
import { getConversationConfirmCopy } from "./conversation-confirm.ts";

test("getConversationConfirmCopy states everyone-impact clearly for delete and leave actions", () => {
  const dm = getConversationConfirmCopy({
    kind: "delete-dm",
    conversationTitle: "Bob Rivera",
  });
  assert.equal(dm.title, "Delete chat with Bob Rivera?");
  assert.match(dm.description, /for both you and Bob Rivera/i);
  assert.equal(dm.confirmLabel, "Delete chat");

  const grpDelete = getConversationConfirmCopy({
    kind: "delete-group",
    conversationTitle: "Design & Engineering",
  });
  assert.equal(grpDelete.title, 'Delete "Design & Engineering"?');
  assert.match(grpDelete.description, /for every participant/i);
  assert.equal(grpDelete.confirmLabel, "Delete group");

  const leave = getConversationConfirmCopy({
    kind: "leave-group",
    conversationTitle: "Release Updates",
    isOnlyParticipant: false,
  });
  assert.equal(leave.title, 'Leave "Release Updates"?');
  assert.match(leave.description, /removed from this group/i);

  const leaveLast = getConversationConfirmCopy({
    kind: "leave-group",
    conversationTitle: "Solo Room",
    isOnlyParticipant: true,
  });
  assert.match(leaveLast.description, /last member left.*permanently deletes/i);
});
