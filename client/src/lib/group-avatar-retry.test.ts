import assert from "node:assert/strict";
import test from "node:test";
import type { PopulatedConversation } from "../types/chat.ts";
import {
  executeCreateGroupWithOptionalAvatar,
  executeRetryGroupAvatarUpload,
} from "./group-avatar-retry.ts";

function makeGroup(id = "grp-1", withAvatar = false): PopulatedConversation {
  return {
    _id: id,
    isGroup: true,
    name: "Launch Squad",
    participants: [],
    admin: [],
    ...(withAvatar ? { groupAvatar: { url: "/uploads/group-avatar.jpg" } } : {}),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

test("new group follow-up avatar failure keeps group created, warns user, and succeeds cleanly on details-panel retry", async () => {
  const retryStore = new Map<string, File>();
  const notifications: string[] = [];
  const currentConvRef: { current: PopulatedConversation | null } = {
    current: null,
  };
  let uploadAttempt = 0;

  const avatarFile = new File(["img-bytes"], "crew.jpg", {
    type: "image/jpeg",
  });

  // 1. Group creation succeeds, follow-up avatar upload fails
  const createResult = await executeCreateGroupWithOptionalAvatar({
    name: "Launch Squad",
    participantIds: ["u-2"],
    avatarFile,
    createGroupFn: async () => ({
      data: { conversation: makeGroup("grp-1", false) },
    }),
    uploadGroupAvatarFn: async () => {
      uploadAttempt += 1;
      throw new Error("Temporary network timeout");
    },
    onCreated: (conv) => {
      currentConvRef.current = conv;
    },
    setPendingRetryAvatar: (id, file) => {
      retryStore.set(id, file);
    },
    clearPendingRetryAvatar: (id) => {
      retryStore.delete(id);
    },
    onCreateError: (_err, msg) => notifications.push(`createErr:${msg}`),
    onAvatarUploadFailed: (msg) => notifications.push(`warn:${msg}`),
  });

  assert.equal(createResult.avatarUploadFailed, true);
  assert.equal(createResult.conversation?._id, "grp-1");
  assert.equal(currentConvRef.current?._id, "grp-1");
  assert.equal(retryStore.get("grp-1"), avatarFile);
  assert.match(notifications[0] ?? "", /Group created, but failed to upload/i);
  assert.match(notifications[0] ?? "", /retry/i);

  // 2. Retry fails once -> preserves File in retry store for another attempt
  const firstRetryOk = await executeRetryGroupAvatarUpload({
    conversationId: "grp-1",
    conversationName: "Launch Squad",
    getPendingRetryAvatar: (id) => retryStore.get(id),
    clearPendingRetryAvatar: (id) => {
      retryStore.delete(id);
    },
    uploadGroupAvatarFn: async () => {
      uploadAttempt += 1;
      throw new Error("Still offline");
    },
    onConversationUpdated: (conv) => {
      currentConvRef.current = conv;
    },
    onSuccess: (msg) => notifications.push(`ok:${msg}`),
    onError: (_err, fallback) => notifications.push(`retryErr:${fallback}`),
  });

  assert.equal(firstRetryOk, false);
  assert.equal(retryStore.get("grp-1"), avatarFile);
  assert.equal(notifications.at(-1), "retryErr:Failed to upload group photo");

  // 3. Retry succeeds -> updates conversation avatar and clears retry entry
  const secondRetryOk = await executeRetryGroupAvatarUpload({
    conversationId: "grp-1",
    conversationName: "Launch Squad",
    getPendingRetryAvatar: (id) => retryStore.get(id),
    clearPendingRetryAvatar: (id) => {
      retryStore.delete(id);
    },
    uploadGroupAvatarFn: async (_id, formData) => {
      uploadAttempt += 1;
      assert.equal(formData.get("groupAvatar"), avatarFile);
      return { data: { conversation: makeGroup("grp-1", true) } };
    },
    onConversationUpdated: (conv) => {
      currentConvRef.current = conv;
    },
    onSuccess: (msg) => notifications.push(`ok:${msg}`),
    onError: (_err, fallback) => notifications.push(`retryErr:${fallback}`),
  });

  assert.equal(secondRetryOk, true);
  assert.equal(uploadAttempt, 3);
  assert.equal(retryStore.has("grp-1"), false);
  assert.equal(currentConvRef.current?.groupAvatar?.url, "/uploads/group-avatar.jpg");
  assert.equal(notifications.at(-1), "ok:Group photo updated");
});
