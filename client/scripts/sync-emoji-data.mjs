import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, "..");
const srcDir = path.join(clientDir, "node_modules", "emojibase-data", "en");
const destDir = path.join(clientDir, "public", "emoji", "en");

const FILES = ["data.json", "messages.json"];

if (!fs.existsSync(srcDir)) {
  throw new Error(
    `Missing emojibase-data English assets at ${srcDir}. Run npm install in client/.`
  );
}

fs.mkdirSync(destDir, { recursive: true });

for (const filename of FILES) {
  const srcPath = path.join(srcDir, filename);
  const destPath = path.join(destDir, filename);
  fs.copyFileSync(srcPath, destPath);
  const { size } = fs.statSync(destPath);
  console.log(
    `[sync-emoji-data] Copied ${filename} -> public/emoji/en/${filename} (${size} bytes)`
  );
}
