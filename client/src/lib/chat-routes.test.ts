import assert from "node:assert/strict";
import test from "node:test";
import type { PopulatedConversation } from "../types/chat.ts";
import {
  CHAT_BASE_PATH,
  getChatPath,
  resolveChatRouteState,
  resolveTabForConversation,
} from "./chat-routes.ts";

function makeConversation(
  id: string,
  isGroup = false
): PopulatedConversation {
  return {
    _id: id,
    isGroup,
    name: isGroup ? "Design Squad" : undefined,
    participants: [],
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
  };
}

test("getChatPath returns /chat when empty and /chat/:conversationId when set", () => {
  assert.equal(getChatPath(null), CHAT_BASE_PATH);
  assert.equal(getChatPath(undefined), CHAT_BASE_PATH);
  assert.equal(getChatPath("   "), CHAT_BASE_PATH);
  assert.equal(getChatPath("66f000105"), "/chat/66f000105");
  assert.equal(getChatPath("a/b?c"), "/chat/a%2Fb%3Fc");
});

test("resolveChatRouteState returns idle on /chat without a conversationId", () => {
  const state = resolveChatRouteState({
    routeConversationId: undefined,
    conversations: [makeConversation("conv-1")],
    hasLoadedConversations: true,
    isLoadingConversations: false,
  });
  assert.deepEqual(state, { status: "idle" });
});

test("resolveChatRouteState stays loading before conversations finish initial fetch", () => {
  const state = resolveChatRouteState({
    routeConversationId: "conv-1",
    conversations: [],
    hasLoadedConversations: false,
    isLoadingConversations: true,
  });
  assert.deepEqual(state, { status: "loading", conversationId: "conv-1" });
});

test("resolveChatRouteState resolves ready immediately when matched even during background refetch", () => {
  const conv = makeConversation("conv-1", true);
  const state = resolveChatRouteState({
    routeConversationId: "conv-1",
    conversations: [conv],
    hasLoadedConversations: true,
    isLoadingConversations: true,
  });
  assert.equal(state.status, "ready");
  if (state.status === "ready") {
    assert.equal(state.conversation._id, "conv-1");
  }
});

test("resolveChatRouteState returns not_found for unknown or inaccessible ids after fetch completes", () => {
  const state = resolveChatRouteState({
    routeConversationId: "missing-id",
    conversations: [makeConversation("conv-1")],
    hasLoadedConversations: true,
    isLoadingConversations: false,
  });
  assert.deepEqual(state, {
    status: "not_found",
    conversationId: "missing-id",
  });
});

test("resolveTabForConversation keeps unified tab when present and syncs specific tabs", () => {
  const dm = makeConversation("conv-dm", false);
  const group = makeConversation("conv-grp", true);

  assert.equal(resolveTabForConversation("dm", group), "groups");
  assert.equal(resolveTabForConversation("groups", dm), "dm");
  assert.equal(resolveTabForConversation("all", group, "all"), "all");
  assert.equal(resolveTabForConversation("dm", group, "all"), "groups");
});
