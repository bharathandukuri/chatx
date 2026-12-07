import fs from "node:fs";
import path from "node:path";

type SharedAttachmentRulesModule =
  typeof import("../../../shared/attachment-rules.mjs");

export const DEFAULT_SHARED_RULES_PATH = path.resolve(
  __dirname,
  "../../../shared/attachment-rules.mjs",
);

const REQUIRED_NUMERIC_EXPORTS: Array<keyof SharedAttachmentRulesModule> = [
  "ATTACHMENT_MAX_FILES",
  "DEFAULT_MAX_FILE_SIZE_MB",
  "AVATAR_MAX_FILE_SIZE_MB",
  "GROUP_NAME_MIN_LENGTH",
  "GROUP_NAME_MAX_LENGTH",
  "GROUP_DESCRIPTION_MAX_LENGTH",
  "GROUP_MAX_PARTICIPANTS",
  "REPORT_REASON_MIN_LENGTH",
  "REPORT_REASON_MAX_LENGTH",
  "USER_SEARCH_MIN_LENGTH",
  "USER_SEARCH_MAX_LENGTH",
];

/**
 * Checks whether the current Node.js runtime meets ChatX's >=22.12.0 minimum
 * (required for unflagged CommonJS `require()` of ESM `shared/*.mjs` modules).
 */
export function isSupportedNodeVersion(
  versionString: string = process.versions.node,
): boolean {
  const [majorStr = "0", minorStr = "0"] = versionString.split(".");
  const major = Number.parseInt(majorStr, 10);
  const minor = Number.parseInt(minorStr, 10);
  if (!Number.isFinite(major) || !Number.isFinite(minor)) return false;
  return major > 22 || (major === 22 && minor >= 12);
}

/**
 * Loads and validates the shared ESM validation constants from `<repo>/shared/`.
 * Throws an actionable startup error if `shared/` was omitted from deployment
 * or the active Node version is older than 22.12.0.
 */
export function loadSharedAttachmentRules(
  modulePath: string = DEFAULT_SHARED_RULES_PATH,
): SharedAttachmentRulesModule {
  const resolvedPath = path.resolve(modulePath);

  if (!isSupportedNodeVersion()) {
    throw new Error(
      `[Startup] Node.js v${process.versions.node} is unsupported. ChatX requires Node.js >= 22.12.0 to load shared ESM validation rules at "${resolvedPath}".`,
    );
  }

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(
      `[Startup] Missing shared validation rules at "${resolvedPath}". Copy the repository "shared/" directory alongside "backend/" in your deployment layout (e.g., /opt/chatx/shared alongside /opt/chatx/backend).`,
    );
  }

  let loaded: Partial<SharedAttachmentRulesModule>;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require(resolvedPath) as Partial<SharedAttachmentRulesModule>;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(
      `[Startup] Failed to load shared validation rules from "${resolvedPath}". Ensure the "shared/" directory is readable and Node.js >= 22.12.0 is running. Cause: ${reason}`,
    );
  }

  for (const key of REQUIRED_NUMERIC_EXPORTS) {
    if (typeof loaded[key] !== "number") {
      throw new Error(
        `[Startup] Shared rules module at "${resolvedPath}" is invalid or incomplete: expected numeric export "${String(key)}".`,
      );
    }
  }

  if (
    !loaded.ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION ||
    typeof loaded.ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION !== "object" ||
    !Array.isArray(loaded.DANGEROUS_OR_KNOWN_EXTENSIONS_LIST)
  ) {
    throw new Error(
      `[Startup] Shared rules module at "${resolvedPath}" is missing expected attachment allowlist exports.`,
    );
  }

  return loaded as SharedAttachmentRulesModule;
}

const sharedRules = loadSharedAttachmentRules();

/**
 * Explicitly verifies the shared validation module is loaded cleanly during server startup.
 */
export function verifySharedAttachmentRules(): SharedAttachmentRulesModule {
  return loadSharedAttachmentRules();
}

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
