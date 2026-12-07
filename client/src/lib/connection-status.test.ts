import assert from "node:assert/strict";
import test from "node:test";
import { resolveConnectionBannerState } from "./connection-status.ts";

test("resolveConnectionBannerState suppresses flash before initial connect and shows when offline or disconnected", () => {
  // Unauthenticated never shows banner
  assert.deepEqual(
    resolveConnectionBannerState({
      isAuthenticated: false,
      isNavigatorOnline: false,
      socketConnected: false,
      hasEverConnected: true,
      hasConnectError: true,
    }),
    { visible: false, message: "" }
  );

  // Healthy initial connect handshake does not flash banner
  assert.deepEqual(
    resolveConnectionBannerState({
      isAuthenticated: true,
      isNavigatorOnline: true,
      socketConnected: false,
      hasEverConnected: false,
      hasConnectError: false,
    }),
    { visible: false, message: "" }
  );

  // Browser goes offline even if socket hasn't timed out yet -> banner shows immediately
  assert.deepEqual(
    resolveConnectionBannerState({
      isAuthenticated: true,
      isNavigatorOnline: false,
      socketConnected: true,
      hasEverConnected: true,
      hasConnectError: false,
    }),
    { visible: true, message: "You're offline. Reconnecting…" }
  );

  // Socket drops after connecting -> banner shows
  assert.deepEqual(
    resolveConnectionBannerState({
      isAuthenticated: true,
      isNavigatorOnline: true,
      socketConnected: false,
      hasEverConnected: true,
      hasConnectError: false,
    }),
    { visible: true, message: "You're offline. Reconnecting…" }
  );

  // Initial connect failure -> banner shows
  assert.deepEqual(
    resolveConnectionBannerState({
      isAuthenticated: true,
      isNavigatorOnline: true,
      socketConnected: false,
      hasEverConnected: false,
      hasConnectError: true,
    }),
    { visible: true, message: "You're offline. Reconnecting…" }
  );

  // Back online and connected -> disappears
  assert.deepEqual(
    resolveConnectionBannerState({
      isAuthenticated: true,
      isNavigatorOnline: true,
      socketConnected: true,
      hasEverConnected: true,
      hasConnectError: false,
    }),
    { visible: false, message: "" }
  );
});
