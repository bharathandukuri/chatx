import assert from "node:assert/strict";
import test from "node:test";
import { getWrappedFocusIndex } from "./focus-trap.ts";

test("getWrappedFocusIndex wraps Tab from last or outside to first and Shift+Tab from first to last", () => {
  assert.equal(
    getWrappedFocusIndex({ count: 0, currentIndex: 0, shiftKey: false }),
    null
  );
  assert.equal(
    getWrappedFocusIndex({ count: 4, currentIndex: 3, shiftKey: false }),
    0
  );
  assert.equal(
    getWrappedFocusIndex({ count: 4, currentIndex: -1, shiftKey: false }),
    0
  );
  assert.equal(
    getWrappedFocusIndex({ count: 4, currentIndex: 1, shiftKey: false }),
    null
  );
  assert.equal(
    getWrappedFocusIndex({ count: 4, currentIndex: 0, shiftKey: true }),
    3
  );
  assert.equal(
    getWrappedFocusIndex({ count: 4, currentIndex: -1, shiftKey: true }),
    3
  );
  assert.equal(
    getWrappedFocusIndex({ count: 4, currentIndex: 2, shiftKey: true }),
    null
  );
});
