import path from "node:path";

// Load cleanly from both `src/config` (ts-node/vitest) and `dist/config` (built CommonJS)
// via the single shared ESM constants module at `<repo>/shared/attachment-rules.mjs`.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const sharedRules = require(
  path.resolve(__dirname, "../../../shared/attachment-rules.mjs"),
) as typeof import("../../../shared/attachment-rules.mjs");

export const {
  ATTACHMENT_MAX_FILES,
  DEFAULT_MAX_FILE_SIZE_MB,
  AVATAR_MAX_FILE_SIZE_MB,
  AVATAR_ACCEPTED_MIMES_BY_EXTENSION,
  ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION,
  ATTACHMENT_ALLOWED_EXTENSIONS,
  DANGEROUS_OR_KNOWN_EXTENSIONS_LIST,
  GROUP_NAME_MIN_LENGTH,
  GROUP_NAME_MAX_LENGTH,
  GROUP_DESCRIPTION_MAX_LENGTH,
  GROUP_MAX_PARTICIPANTS,
  REPORT_REASON_MIN_LENGTH,
  REPORT_REASON_MAX_LENGTH,
  USER_SEARCH_MIN_LENGTH,
  USER_SEARCH_MAX_LENGTH,
} = sharedRules;
