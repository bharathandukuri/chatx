import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  AVATAR_MAX_FILE_SIZE_MB,
  GROUP_MAX_PARTICIPANTS,
  GROUP_NAME_MAX_LENGTH,
  GROUP_NAME_MIN_LENGTH,
  USER_SEARCH_MIN_LENGTH,
  canProceedGroupStep1,
  canSubmitGroupStep2,
  getGroupNameError,
  getNextKeyboardIndex,
  hasUnsavedGroupDraft,
  validateAvatarFile,
} from "./dialog-utils.ts";

describe("dialog-utils", () => {
  it("enforces shared group name bounds and participant limits", () => {
    assert.equal(GROUP_NAME_MIN_LENGTH, 3);
    assert.equal(GROUP_NAME_MAX_LENGTH, 100);
    assert.equal(GROUP_MAX_PARTICIPANTS, 100);
    assert.equal(USER_SEARCH_MIN_LENGTH, 2);

    assert.equal(getGroupNameError("", false), null);
    assert.equal(getGroupNameError("   ", true), "Group name is required.");
    assert.match(getGroupNameError("ab", true) ?? "", /at least 3/);
    assert.equal(getGroupNameError("abc", true), null);
    assert.match(
      getGroupNameError("a".repeat(GROUP_NAME_MAX_LENGTH + 1), true) ?? "",
      /cannot exceed 100/
    );

    assert.equal(canProceedGroupStep1(0), false);
    assert.equal(canProceedGroupStep1(1), true);
    assert.equal(canProceedGroupStep1(GROUP_MAX_PARTICIPANTS), true);
    assert.equal(canProceedGroupStep1(GROUP_MAX_PARTICIPANTS + 1), false);

    assert.equal(canSubmitGroupStep2("ab", 1), false);
    assert.equal(canSubmitGroupStep2("Team", 0), false);
    assert.equal(canSubmitGroupStep2("Team", 2), true);
  });

  it("tracks unsaved group draft state accurately", () => {
    assert.equal(
      hasUnsavedGroupDraft({
        selectedCount: 0,
        name: "   ",
        hasAvatar: false,
        step: 1,
      }),
      false
    );
    assert.equal(
      hasUnsavedGroupDraft({
        selectedCount: 1,
        name: "",
        hasAvatar: false,
        step: 1,
      }),
      true
    );
    assert.equal(
      hasUnsavedGroupDraft({
        selectedCount: 0,
        name: "Design",
        hasAvatar: false,
        step: 1,
      }),
      true
    );
    assert.equal(
      hasUnsavedGroupDraft({
        selectedCount: 0,
        name: "",
        hasAvatar: true,
        step: 1,
      }),
      true
    );
    assert.equal(
      hasUnsavedGroupDraft({
        selectedCount: 0,
        name: "",
        hasAvatar: false,
        step: 2,
      }),
      true
    );
  });

  it("validates group avatar files against shared extension, MIME, and 5 MB limit", () => {
    assert.deepEqual(
      validateAvatarFile({ name: "photo.png", type: "image/png", size: 1024 }),
      { valid: true }
    );
    assert.equal(
      validateAvatarFile({ name: "photo.gif", type: "image/gif", size: 1024 }).valid,
      false
    );
    assert.equal(
      validateAvatarFile({ name: "photo.png", type: "image/jpeg", size: 1024 }).valid,
      false
    );
    assert.equal(
      validateAvatarFile({
        name: "huge.jpg",
        type: "image/jpeg",
        size: AVATAR_MAX_FILE_SIZE_MB * 1024 * 1024 + 1,
      }).valid,
      false
    );
    assert.equal(
      validateAvatarFile({ name: "empty.webp", type: "image/webp", size: 0 }).valid,
      false
    );
  });

  it("wraps keyboard listbox index cleanly across ArrowUp/ArrowDown/Home/End", () => {
    assert.equal(getNextKeyboardIndex(-1, 0, "ArrowDown"), -1);
    assert.equal(getNextKeyboardIndex(-1, 3, "ArrowDown"), 0);
    assert.equal(getNextKeyboardIndex(0, 3, "ArrowDown"), 1);
    assert.equal(getNextKeyboardIndex(2, 3, "ArrowDown"), 0);
    assert.equal(getNextKeyboardIndex(-1, 3, "ArrowUp"), 2);
    assert.equal(getNextKeyboardIndex(0, 3, "ArrowUp"), 2);
    assert.equal(getNextKeyboardIndex(2, 3, "ArrowUp"), 1);
    assert.equal(getNextKeyboardIndex(1, 3, "Home"), 0);
    assert.equal(getNextKeyboardIndex(0, 3, "End"), 2);
  });
});
