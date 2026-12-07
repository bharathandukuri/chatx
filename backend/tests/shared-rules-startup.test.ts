import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHARED_RULES_PATH,
  isSupportedNodeVersion,
  loadSharedAttachmentRules,
  verifySharedAttachmentRules,
} from "@/config/attachment-rules";

describe("shared attachment rules startup verification", () => {
  it("resolves and validates the repository shared/attachment-rules.mjs module cleanly", () => {
    expect(fs.existsSync(DEFAULT_SHARED_RULES_PATH)).toBe(true);
    const rules = verifySharedAttachmentRules();
    expect(rules.ATTACHMENT_MAX_FILES).toBe(10);
    expect(rules.GROUP_NAME_MIN_LENGTH).toBe(3);
    expect(rules.GROUP_MAX_PARTICIPANTS).toBe(100);
    expect(Array.isArray(rules.DANGEROUS_OR_KNOWN_EXTENSIONS_LIST)).toBe(true);
  });

  it("throws a clear deployment error when shared/attachment-rules.mjs is missing", () => {
    const missingPath = path.join(os.tmpdir(), "nonexistent-chatx-shared", "attachment-rules.mjs");
    expect(() => loadSharedAttachmentRules(missingPath)).toThrow(
      /Missing shared validation rules.*Copy the repository "shared\/" directory alongside "backend\/"/,
    );
  });

  it("throws a clear validation error when the shared module lacks required exports", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "chatx-shared-bad-"));
    const badFile = path.join(tmpDir, "bad-rules.mjs");
    fs.writeFileSync(badFile, "export const ATTACHMENT_MAX_FILES = 'not-a-number';\n", "utf8");
    try {
      expect(() => loadSharedAttachmentRules(badFile)).toThrow(
        /invalid or incomplete: expected numeric export "ATTACHMENT_MAX_FILES"/,
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("checks the >= 22.12.0 minimum Node runtime requirement accurately", () => {
    expect(isSupportedNodeVersion("22.11.0")).toBe(false);
    expect(isSupportedNodeVersion("20.18.1")).toBe(false);
    expect(isSupportedNodeVersion("22.12.0")).toBe(true);
    expect(isSupportedNodeVersion("24.20.0")).toBe(true);
  });
});
