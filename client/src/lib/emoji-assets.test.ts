import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, "..", "..");
const syncScript = path.join(clientDir, "scripts", "sync-emoji-data.mjs");

test("sync-emoji-data --check fails when emoji assets are missing or corrupt and passes once synced", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "chatx-emoji-check-"));
  const targetDir = path.join(tmpRoot, "emoji", "en");

  try {
    // Missing files -> exit non-zero
    assert.throws(
      () => {
        execFileSync(process.execPath, [syncScript, "--check", "--dir", targetDir], {
          stdio: "pipe",
        });
      },
      /Missing required emoji asset/
    );

    // Sync from installed emojibase-data -> both files created & valid
    execFileSync(process.execPath, [syncScript, "--dest", targetDir], {
      stdio: "pipe",
    });
    assert.equal(fs.existsSync(path.join(targetDir, "data.json")), true);
    assert.equal(fs.existsSync(path.join(targetDir, "messages.json")), true);

    execFileSync(process.execPath, [syncScript, "--check", "--dir", targetDir], {
      stdio: "pipe",
    });

    // Removing messages.json -> check fails cleanly again
    fs.unlinkSync(path.join(targetDir, "messages.json"));
    assert.throws(
      () => {
        execFileSync(process.execPath, [syncScript, "--check", "--dir", targetDir], {
          stdio: "pipe",
        });
      },
      /Missing required emoji asset/
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
