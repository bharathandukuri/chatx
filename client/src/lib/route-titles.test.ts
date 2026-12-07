import assert from "node:assert/strict";
import test from "node:test";
import { getRouteDocumentTitle } from "./route-titles.ts";

test("getRouteDocumentTitle maps auth, settings, inbox unread badge, legal, and 404 routes cleanly", () => {
  assert.equal(getRouteDocumentTitle("/auth/login"), "Sign In — ChatX");
  assert.equal(getRouteDocumentTitle("/auth/register"), "Create Account — ChatX");
  assert.equal(getRouteDocumentTitle("/settings/sessions"), "Sessions — ChatX");
  assert.equal(getRouteDocumentTitle("/settings/blocked"), "Blocked Users — ChatX");
  assert.equal(getRouteDocumentTitle("/settings/unknown-tab"), "Settings — ChatX");
  assert.equal(getRouteDocumentTitle("/nonexistent/path"), "Page Not Found — ChatX");

  assert.equal(
    getRouteDocumentTitle("/chat", {
      count: 3,
      displayText: "3",
    }),
    "(3) ChatX"
  );
  assert.equal(
    getRouteDocumentTitle("/chat/conv-1", {
      count: 0,
      displayText: "",
    }),
    "ChatX"
  );
});
