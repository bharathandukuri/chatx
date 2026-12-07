import assert from "node:assert/strict";
import test from "node:test";
import { ATTACHMENT_MAX_FILES, DEFAULT_MAX_FILE_SIZE_MB } from "../../../shared/attachment-rules.mjs";
import {
  formatRejectedAttachmentsMessage,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  validateAttachmentBatch,
} from "./attachment-validation.ts";
import {
  extractClipboardFiles,
  insertTextAtCaret,
  isFileDragEvent,
  resolveComposerDisabledState,
  shouldSubmitComposerKey,
} from "./composer-utils.ts";
import {
  clearAllDrafts,
  clearConversationDraft,
  getConversationDraft,
  getDraftCountForTests,
  setConversationDraft,
} from "./draft-store.ts";

test("shouldSubmitComposerKey handles Enter, Shift+Enter, IME composition, and touch devices", () => {
  assert.equal(
    shouldSubmitComposerKey({ key: "Enter", shiftKey: false }),
    true
  );
  assert.equal(
    shouldSubmitComposerKey({ key: "Enter", shiftKey: true }),
    false
  );
  assert.equal(
    shouldSubmitComposerKey({ key: "Enter", shiftKey: false, isComposing: true }),
    false
  );
  assert.equal(
    shouldSubmitComposerKey({ key: "Enter", shiftKey: false, keyCode: 229 }),
    false
  );
  assert.equal(
    shouldSubmitComposerKey({ key: "Enter", shiftKey: false, isTouchDevice: true }),
    false
  );
  assert.equal(
    shouldSubmitComposerKey({ key: "Escape", shiftKey: false }),
    false
  );
});

test("insertTextAtCaret inserts emojis at cursor and replaces active selection cleanly", () => {
  const middle = insertTextAtCaret({
    value: "Hello world",
    selectionStart: 5,
    selectionEnd: 5,
    insert: " 👋🏽",
  });
  assert.equal(middle.nextValue, "Hello 👋🏽 world");
  assert.equal(middle.nextCursor, 5 + " 👋🏽".length);

  const replaced = insertTextAtCaret({
    value: "Check [this] out",
    selectionStart: 6,
    selectionEnd: 12,
    insert: "🎉",
  });
  assert.equal(replaced.nextValue, "Check 🎉 out");
  assert.equal(replaced.nextCursor, 6 + "🎉".length);
});

test("draft store keeps separate per-conversation drafts in memory and clears all on logout reset", () => {
  clearAllDrafts();
  setConversationDraft("conv-1", "Draft for Bob");
  setConversationDraft("conv-2", "Draft for Group");

  assert.equal(getConversationDraft("conv-1"), "Draft for Bob");
  assert.equal(getConversationDraft("conv-2"), "Draft for Group");
  assert.equal(getDraftCountForTests(), 2);

  setConversationDraft("conv-1", "");
  assert.equal(getConversationDraft("conv-1"), "");
  assert.equal(getDraftCountForTests(), 1);

  clearConversationDraft("conv-2");
  assert.equal(getDraftCountForTests(), 0);

  setConversationDraft("conv-3", "Unsaved note");
  clearAllDrafts();
  assert.equal(getConversationDraft("conv-3"), "");
  assert.equal(getDraftCountForTests(), 0);
});

test("attachment validation shares backend limits and handles mixed accepted/rejected batches", () => {
  assert.equal(ATTACHMENT_MAX_FILES, 10);
  assert.equal(MAX_FILE_SIZE_MB, DEFAULT_MAX_FILE_SIZE_MB);

  const validPhoto = new File([new Uint8Array(512)], "photo.png", {
    type: "image/png",
  });
  const validPdf = new File([new Uint8Array(1024)], "notes.pdf", {
    type: "application/pdf",
  });
  const badType = new File([new Uint8Array(64)], "script.exe", {
    type: "application/x-msdownload",
  });
  const spoofDoubleExt = new File([new Uint8Array(64)], "malware.php.jpg", {
    type: "image/jpeg",
  });
  const oversized = {
    name: "huge.mp4",
    type: "video/mp4",
    size: MAX_FILE_SIZE_BYTES + 1,
  } as File;

  const mixed = validateAttachmentBatch(
    [validPhoto, badType, spoofDoubleExt, oversized, validPdf],
    0
  );
  assert.deepEqual(
    mixed.accepted.map((f) => f.name),
    ["photo.png", "notes.pdf"]
  );
  assert.deepEqual(
    mixed.rejected.map((r) => [r.file.name, r.reason]),
    [
      ["script.exe", "type_not_allowed"],
      ["malware.php.jpg", "type_not_allowed"],
      ["huge.mp4", "too_large"],
    ]
  );

  const msg = formatRejectedAttachmentsMessage(mixed.rejected);
  assert.ok(msg.includes("script.exe: file type not allowed"));
  assert.ok(msg.includes(`huge.mp4: too large (max ${MAX_FILE_SIZE_MB} MB)`));

  // Enforce max 10 files total including existing pending items
  const batchOverflow = validateAttachmentBatch([validPhoto, validPdf], 9);
  assert.equal(batchOverflow.accepted.length, 1);
  assert.equal(batchOverflow.rejected.length, 1);
  assert.equal(batchOverflow.rejected[0].reason, "too_many");
});

test("extractClipboardFiles and isFileDragEvent separate files from plain text", () => {
  const pastedImg = new File([new Uint8Array(32)], "screenshot.png", {
    type: "image/png",
    lastModified: 1234,
  });

  const extracted = extractClipboardFiles({
    items: [
      { kind: "string" },
      { kind: "file", getAsFile: () => pastedImg },
    ],
    files: [pastedImg],
  });
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].name, "screenshot.png");

  assert.deepEqual(
    extractClipboardFiles({ items: [{ kind: "string" }], files: [] }),
    []
  );
  assert.equal(isFileDragEvent({ types: ["Files"] }), true);
  assert.equal(isFileDragEvent({ types: ["text/plain", "text/uri-list"] }), false);
});

test("resolveComposerDisabledState handles blocked user, non-member group, and avoids leaking peer block", () => {
  assert.deepEqual(
    resolveComposerDisabledState({
      isGroup: false,
      participantIds: ["alice", "bob"],
      currentUserId: "alice",
      otherParticipantId: "bob",
      blockedUserIds: ["bob"],
    }),
    {
      isDisabled: true,
      disabledReason: "You blocked this user. Unblock to send messages.",
      isBlockedByCurrentUser: true,
      isRemovedFromGroup: false,
      canUnblockInline: true,
    }
  );

  // When Bob blocked Alice (not Alice blocking Bob), Alice's blockedUserIds is empty -> no leak
  assert.deepEqual(
    resolveComposerDisabledState({
      isGroup: false,
      participantIds: ["alice", "bob"],
      currentUserId: "alice",
      otherParticipantId: "bob",
      blockedUserIds: [],
    }),
    {
      isDisabled: false,
      disabledReason: null,
      isBlockedByCurrentUser: false,
      isRemovedFromGroup: false,
      canUnblockInline: false,
    }
  );

  // Non-member in a group shows explicit explanation without inline unblock
  assert.deepEqual(
    resolveComposerDisabledState({
      isGroup: true,
      participantIds: ["bob", "carol"],
      currentUserId: "alice",
      otherParticipantId: null,
      blockedUserIds: ["bob"],
    }),
    {
      isDisabled: true,
      disabledReason: "You are no longer a member of this group.",
      isBlockedByCurrentUser: false,
      isRemovedFromGroup: true,
      canUnblockInline: false,
    }
  );

  // Active group member keeps composer enabled even if they blocked another member
  assert.deepEqual(
    resolveComposerDisabledState({
      isGroup: true,
      participantIds: ["alice", "bob"],
      currentUserId: "alice",
      otherParticipantId: null,
      blockedUserIds: ["bob"],
    }),
    {
      isDisabled: false,
      disabledReason: null,
      isBlockedByCurrentUser: false,
      isRemovedFromGroup: false,
      canUnblockInline: false,
    }
  );
});
