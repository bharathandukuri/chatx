import assert from "node:assert/strict";
import test from "node:test";
import { shouldCloseDetailsOnResize } from "./layout-utils.ts";

test("shouldCloseDetailsOnResize closes details when crossing 1280px in either direction", () => {
  assert.equal(shouldCloseDetailsOnResize(true, false), true);
  assert.equal(shouldCloseDetailsOnResize(false, true), true);
  assert.equal(shouldCloseDetailsOnResize(true, true), false);
  assert.equal(shouldCloseDetailsOnResize(false, false), false);
});
