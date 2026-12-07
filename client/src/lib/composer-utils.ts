export type ComposerKeyInput = {
  key: string;
  shiftKey: boolean;
  isComposing?: boolean;
  keyCode?: number;
  isTouchDevice?: boolean;
};

/**
 * Desktop Enter submits when not Shift+Enter and not inside an IME composition
 * session; mobile/touch Enter inserts a newline cleanly.
 */
export function shouldSubmitComposerKey(input: ComposerKeyInput): boolean {
  if (input.isComposing || input.keyCode === 229) return false;
  if (input.key !== "Enter") return false;
  if (input.shiftKey || input.isTouchDevice) return false;
  return true;
}

export type CaretInsertInput = {
  value: string;
  selectionStart: number | null | undefined;
  selectionEnd: number | null | undefined;
  insert: string;
};

export type CaretInsertResult = {
  nextValue: string;
  nextCursor: number;
};

/** Inserts an emoji or snippet at the current caret/selection range and returns the updated cursor position. */
export function insertTextAtCaret({
  value,
  selectionStart,
  selectionEnd,
  insert,
}: CaretInsertInput): CaretInsertResult {
  const len = value.length;
  const rawStart =
    typeof selectionStart === "number" && Number.isFinite(selectionStart)
      ? selectionStart
      : len;
  const rawEnd =
    typeof selectionEnd === "number" && Number.isFinite(selectionEnd)
      ? selectionEnd
      : rawStart;

  const start = Math.max(0, Math.min(len, rawStart));
  const end = Math.max(start, Math.min(len, rawEnd));
  const nextValue = value.slice(0, start) + insert + value.slice(end);
  return {
    nextValue,
    nextCursor: start + insert.length,
  };
}

export type ClipboardDataLike = {
  items?: ArrayLike<{ kind?: string; getAsFile?: () => File | null }> | null;
  files?: ArrayLike<File> | null;
};

/**
 * Extracts pasted binary files/images without hijacking plain-text paste.
 * Deduplicates across `clipboardData.items` and `clipboardData.files`.
 */
export function extractClipboardFiles(
  clipboardData: ClipboardDataLike | null | undefined
): File[] {
  if (!clipboardData) return [];

  const collected: File[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (file: File | null | undefined) => {
    if (!file) return;
    const key = `${file.name}:${file.size}:${file.type}:${file.lastModified}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    collected.push(file);
  };

  if (clipboardData.items) {
    for (let i = 0; i < clipboardData.items.length; i += 1) {
      const item = clipboardData.items[i];
      if (item?.kind === "file" && typeof item.getAsFile === "function") {
        pushUnique(item.getAsFile());
      }
    }
  }

  if (clipboardData.files) {
    for (let i = 0; i < clipboardData.files.length; i += 1) {
      pushUnique(clipboardData.files[i]);
    }
  }

  return collected;
}

/** Returns true only when a drag operation carries OS/clipboard files. */
export function isFileDragEvent(
  dataTransfer: { types?: ArrayLike<string> | null } | null | undefined
): boolean {
  if (!dataTransfer?.types) return false;
  return Array.from(dataTransfer.types).includes("Files");
}

export type ComposerDisabledStateInput = {
  isGroup: boolean;
  participantIds: readonly string[];
  currentUserId: string;
  otherParticipantId?: string | null;
  blockedUserIds: readonly string[];
};

export type ComposerDisabledState = {
  isDisabled: boolean;
  disabledReason: string | null;
  isBlockedByCurrentUser: boolean;
  isRemovedFromGroup: boolean;
  canUnblockInline: boolean;
};

/**
 * Resolves whether the message composer must be disabled.
 * Deliberately inspects only `blockedUserIds` (users blocked by the current user)
 * so peer blocks are never surfaced or leaked in the composer UI.
 */
export function resolveComposerDisabledState({
  isGroup,
  participantIds,
  currentUserId,
  otherParticipantId,
  blockedUserIds,
}: ComposerDisabledStateInput): ComposerDisabledState {
  const isBlockedByCurrentUser =
    !isGroup &&
    Boolean(otherParticipantId) &&
    blockedUserIds.includes(otherParticipantId as string);

  const isRemovedFromGroup = isGroup && !participantIds.includes(currentUserId);

  const disabledReason = isBlockedByCurrentUser
    ? "You blocked this user. Unblock to send messages."
    : isRemovedFromGroup
      ? "You are no longer a member of this group."
      : null;

  return {
    isDisabled: Boolean(disabledReason),
    disabledReason,
    isBlockedByCurrentUser,
    isRemovedFromGroup,
    canUnblockInline: isBlockedByCurrentUser && Boolean(otherParticipantId),
  };
}
