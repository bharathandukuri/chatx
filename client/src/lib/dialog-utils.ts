import {
  AVATAR_ACCEPTED_MIMES_BY_EXTENSION,
  AVATAR_MAX_FILE_SIZE_MB,
  GROUP_MAX_PARTICIPANTS,
  GROUP_NAME_MAX_LENGTH,
  GROUP_NAME_MIN_LENGTH,
  USER_SEARCH_MIN_LENGTH,
} from "../../../shared/attachment-rules.mjs";

export {
  AVATAR_MAX_FILE_SIZE_MB,
  GROUP_MAX_PARTICIPANTS,
  GROUP_NAME_MAX_LENGTH,
  GROUP_NAME_MIN_LENGTH,
  USER_SEARCH_MIN_LENGTH,
};

export const AVATAR_INPUT_ACCEPT = [
  ...Object.keys(AVATAR_ACCEPTED_MIMES_BY_EXTENSION),
  "image/jpeg",
  "image/png",
  "image/webp",
].join(",");

/**
 * Validates a group name against shared backend bounds.
 */
export function getGroupNameError(rawName: string, touched = true): string | null {
  if (!touched) return null;
  const trimmed = rawName.trim();
  if (trimmed.length === 0) {
    return "Group name is required.";
  }
  if (trimmed.length < GROUP_NAME_MIN_LENGTH) {
    return `Group name must be at least ${GROUP_NAME_MIN_LENGTH} characters.`;
  }
  if (trimmed.length > GROUP_NAME_MAX_LENGTH) {
    return `Group name cannot exceed ${GROUP_NAME_MAX_LENGTH} characters.`;
  }
  return null;
}

/**
 * Returns whether Step 1 of group creation can advance to Step 2.
 */
export function canProceedGroupStep1(selectedCount: number): boolean {
  return selectedCount >= 1 && selectedCount <= GROUP_MAX_PARTICIPANTS;
}

/**
 * Returns whether Step 2 of group creation has valid members and group name.
 */
export function canSubmitGroupStep2(rawName: string, selectedCount: number): boolean {
  return canProceedGroupStep1(selectedCount) && getGroupNameError(rawName, true) === null;
}

/**
 * Returns whether closing the New Group dialog should confirm discarding unsaved input.
 */
export function hasUnsavedGroupDraft(state: {
  selectedCount: number;
  name: string;
  hasAvatar: boolean;
  step: 1 | 2;
}): boolean {
  return (
    state.selectedCount > 0 ||
    state.name.trim().length > 0 ||
    state.hasAvatar ||
    state.step === 2
  );
}

/**
 * Validates an avatar image file against shared backend extension, MIME, and size limits.
 */
export function validateAvatarFile(file: {
  name: string;
  type?: string;
  size: number;
}): { valid: true } | { valid: false; reason: string } {
  const lowerName = file.name.toLowerCase();
  const dotIndex = lowerName.lastIndexOf(".");
  const ext = dotIndex >= 0 ? lowerName.slice(dotIndex) : "";

  const mimesByExt = AVATAR_ACCEPTED_MIMES_BY_EXTENSION as Record<
    string,
    readonly string[]
  >;
  const allowedMimes = mimesByExt[ext];
  if (!allowedMimes) {
    return {
      valid: false,
      reason: "Please choose a JPG, PNG, or WebP image.",
    };
  }

  const normalizedMime = file.type?.trim().toLowerCase() ?? "";
  if (normalizedMime && !allowedMimes.includes(normalizedMime)) {
    return {
      valid: false,
      reason: "Unsupported image format. Please choose a JPG, PNG, or WebP image.",
    };
  }

  const maxBytes = AVATAR_MAX_FILE_SIZE_MB * 1024 * 1024;
  if (file.size <= 0) {
    return {
      valid: false,
      reason: "The selected image file is empty.",
    };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      reason: `Group photo must be ${AVATAR_MAX_FILE_SIZE_MB} MB or smaller.`,
    };
  }

  return { valid: true };
}

/**
 * Computes the next highlighted index in a listbox given a navigation key.
 */
export function getNextKeyboardIndex(
  currentIndex: number,
  count: number,
  key: "ArrowDown" | "ArrowUp" | "Home" | "End"
): number {
  if (count <= 0) return -1;
  switch (key) {
    case "ArrowDown":
      return currentIndex < 0 ? 0 : (currentIndex + 1) % count;
    case "ArrowUp":
      return currentIndex <= 0 ? count - 1 : currentIndex - 1;
    case "Home":
      return 0;
    case "End":
      return count - 1;
  }
}
