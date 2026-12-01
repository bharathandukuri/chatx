import assert from "node:assert/strict";
import test from "node:test";
import { AxiosError } from "axios";
import type { PopulatedConversation } from "../types/chat.ts";
import { executeLeaveGroup } from "./conversation-actions.ts";

function makeConversation(id = "conv-1"): PopulatedConversation {
  return {
    _id: id,
    isGroup: true,
    name: "Test Group",
    participants: [],
    admin: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

test("executeLeaveGroup removes local conversation and closes only after server succeeds", async () => {
  const events: string[] = [];
  const updated = makeConversation("conv-1");

  const ok = await executeLeaveGroup({
    conversationId: "conv-1",
    leaveConversationFn: async () => {
      events.push("api:leave");
      return { data: { conversation: updated } };
    },
    onConversationUpdated: (conv) => events.push(`update:${conv._id}`),
    removeConversationLocally: (id) => events.push(`remove:${id}`),
    onClose: () => events.push("close"),
    onSuccess: (msg) => events.push(`success:${msg}`),
    onError: (msg) => events.push(`error:${msg}`),
    logError: () => {},
  });

  assert.equal(ok, true);
  assert.deepEqual(events, [
    "api:leave",
    "update:conv-1",
    "remove:conv-1",
    "close",
    "success:Left group successfully",
  ]);
});

test("executeLeaveGroup keeps user in group and reports error when server fails", async () => {
  const events: string[] = [];
  const axiosErr = new AxiosError("Forbidden", "403", undefined, undefined, {
    status: 403,
    statusText: "Forbidden",
    headers: {},
    config: {} as never,
    data: { message: "Promote another admin before leaving" },
  });

  const ok = await executeLeaveGroup({
    conversationId: "conv-1",
    leaveConversationFn: async () => {
      events.push("api:leave");
      throw axiosErr;
    },
    onConversationUpdated: (conv) => events.push(`update:${conv._id}`),
    removeConversationLocally: (id) => events.push(`remove:${id}`),
    onClose: () => events.push("close"),
    onSuccess: (msg) => events.push(`success:${msg}`),
    onError: (msg) => events.push(`error:${msg}`),
    logError: () => {},
  });

  assert.equal(ok, false);
  assert.deepEqual(events, [
    "api:leave",
    "error:Promote another admin before leaving",
  ]);
});

test("executeLeaveGroup falls back to generic error message for non-Axios errors", async () => {
  const errors: string[] = [];
  let removed = false;
  let closed = false;

  const ok = await executeLeaveGroup({
    conversationId: "conv-2",
    leaveConversationFn: async () => {
      throw new Error("Network failure");
    },
    onConversationUpdated: () => {},
    removeConversationLocally: () => {
      removed = true;
    },
    onClose: () => {
      closed = true;
    },
    onSuccess: () => {},
    onError: (msg) => errors.push(msg),
    logError: () => {},
  });

  assert.equal(ok, false);
  assert.equal(removed, false);
  assert.equal(closed, false);
  assert.deepEqual(errors, ["Failed to leave group"]);
});
