import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, "..");
const srcDir = path.join(clientDir, "node_modules", "emojibase-data", "en");
const FILES = ["data.json", "messages.json"];

function parseArgs(argv) {
  const args = { check: false, checkDist: false, dir: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") args.check = true;
    else if (arg === "--check-dist") args.checkDist = true;
    else if ((arg === "--dir" || arg === "--dest") && argv[i + 1]) {
      args.dir = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return args;
}

function resolveTargetDir(args) {
  if (args.dir) return args.dir;
  if (args.checkDist) return path.join(clientDir, "dist", "emoji", "en");
  return path.join(clientDir, "public", "emoji", "en");
}

function verifyAssets(targetDir) {
  for (const filename of FILES) {
    const filePath = path.join(targetDir, filename);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing required emoji asset: ${filePath}`);
    }
    const raw = fs.readFileSync(filePath, "utf8");
    if (raw.trim().length === 0) {
      throw new Error(`Empty emoji asset: ${filePath}`);
    }
    const parsed = JSON.parse(raw);
    if (filename === "data.json" && (!Array.isArray(parsed) || parsed.length === 0)) {
      throw new Error(`Invalid emoji dataset array in ${filePath}`);
    }
    if (filename === "messages.json" && (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.groups))) {
      throw new Error(`Invalid emoji messages catalog in ${filePath}`);
    }
  }
  console.log(`[sync-emoji-data] Verified emoji assets in ${targetDir}`);
}

function copyAssets(targetDir) {
  if (!fs.existsSync(srcDir)) {
    throw new Error(
      `Missing emojibase-data English assets at ${srcDir}. Run npm install in client/.`
    );
  }
  fs.mkdirSync(targetDir, { recursive: true });
  for (const filename of FILES) {
    const srcPath = path.join(srcDir, filename);
    const destPath = path.join(targetDir, filename);
    fs.copyFileSync(srcPath, destPath);
    const { size } = fs.statSync(destPath);
    console.log(
      `[sync-emoji-data] Copied ${filename} -> ${path.relative(clientDir, destPath)} (${size} bytes)`
    );
  }
}

const args = parseArgs(process.argv.slice(2));
const targetDir = resolveTargetDir(args);

if (args.check || args.checkDist) {
  verifyAssets(targetDir);
} else {
  copyAssets(targetDir);
  verifyAssets(targetDir);
}
