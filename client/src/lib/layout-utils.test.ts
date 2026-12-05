import assert from "node:assert/strict";
import test from "node:test";
import {
  getToasterLayoutProps,
  shouldCloseDetailsOnResize,
} from "./layout-utils.ts";

test("shouldCloseDetailsOnResize closes details when crossing 1280px in either direction", () => {
  assert.equal(shouldCloseDetailsOnResize(true, false), true);
  assert.equal(shouldCloseDetailsOnResize(false, true), true);
  assert.equal(shouldCloseDetailsOnResize(true, true), false);
  assert.equal(shouldCloseDetailsOnResize(false, false), false);
});

test("getToasterLayoutProps places dismissible toasts above mobile composer/nav while preserving desktop top-right", () => {
  const mobile = getToasterLayoutProps(true);
  assert.equal(mobile.position, "bottom-center");
  assert.equal(mobile.closeButton, true);
  assert.match(mobile.mobileOffset.bottom, /safe-area-inset-bottom/);

  const desktop = getToasterLayoutProps(false);
  assert.equal(desktop.position, "top-right");
  assert.equal(desktop.closeButton, true);
});
