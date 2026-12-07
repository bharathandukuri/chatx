import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import {
  BACKEND_PORT,
  BACKEND_URL,
  BASE_URL,
  CLIENT_PORT,
  MAILPIT_API,
  MONGO_URI,
} from "./helpers/constants";

const E2E_DIR = import.meta.dirname;
const CLIENT_DIR = path.resolve(E2E_DIR, "..");
const REPO_ROOT = path.resolve(CLIENT_DIR, "..");
const BACKEND_DIR = path.join(REPO_ROOT, "backend");

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForHttp(
  url: string,
  timeoutMs = 30_000,
  label = url,
  proc?: ChildProcess
): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (proc && proc.exitCode !== null) {
      throw new Error(`${label} exited early with code ${proc.exitCode}`);
    }
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry until timeout
    }
    await delay(200);
  }
  throw new Error(`Timed out waiting for ${label} at ${url}`);
}

async function stopProcessGroup(proc: ChildProcess | undefined): Promise<void> {
  if (!proc?.pid) return;
  try {
    process.kill(-proc.pid, "SIGTERM");
  } catch {
    return;
  }
  await delay(500);
  try {
    process.kill(-proc.pid, "SIGKILL");
  } catch {
    // already exited
  }
}

async function clearMailpit(): Promise<void> {
  await fetch(`${MAILPIT_API}/messages`, { method: "DELETE" }).catch(() => {});
}

async function dropTestDatabase(): Promise<void> {
  const dropScript = [
    'const mongoose = require("mongoose");',
    "(async () => {",
    "  await mongoose.connect(process.env.MONGO_URI);",
    "  await mongoose.connection.dropDatabase();",
    "  await mongoose.disconnect();",
    "})().catch((err) => { console.error(err); process.exit(1); });",
  ].join("\n");

  execFileSync("node", ["-e", dropScript], {
    cwd: BACKEND_DIR,
    env: { ...process.env, MONGO_URI },
    stdio: "pipe",
  });
}

export default async function globalSetup() {
  // Verify Mailpit HTTP API is available so registration email verification tests work
  try {
    const mailpitRes = await fetch(`${MAILPIT_API}/messages`);
    if (!mailpitRes.ok) {
      throw new Error(`HTTP ${mailpitRes.status}`);
    }
  } catch (err) {
    throw new Error(
      `Mailpit API (${MAILPIT_API}) is not reachable (${err instanceof Error ? err.message : String(err)}). Start Mailpit before running Playwright E2E tests.`
    );
  }

  await clearMailpit();

  const tempUploadDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "chatx-pw-uploads-")
  );
  const tempFixtureDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "chatx-pw-fixtures-")
  );

  process.env.PW_UPLOAD_DIR = tempUploadDir;
  process.env.PW_FIXTURE_DIR = tempFixtureDir;
  process.env.PW_MONGO_URI = MONGO_URI;
  process.env.PW_BACKEND_PORT = String(BACKEND_PORT);
  process.env.PW_CLIENT_PORT = String(CLIENT_PORT);
  process.env.PW_BASE_URL = BASE_URL;
  process.env.PW_BACKEND_URL = BACKEND_URL;

  execFileSync("npm", ["run", "sync:emoji"], {
    cwd: CLIENT_DIR,
    stdio: "inherit",
  });

  const seedOut = execFileSync("npm", ["run", "seed:demo"], {
    cwd: BACKEND_DIR,
    env: { ...process.env, MONGO_URI, UPLOAD_DIR: tempUploadDir },
    encoding: "utf8",
  });
  const seedMatch = seedOut.match(/\{[\s\S]*\}/);
  if (seedMatch) {
    process.env.PW_SEED_DATA = seedMatch[0];
  }

  let backendLogs = "";
  const backendProc = spawn(
    "npx",
    ["ts-node", "--files", "-r", "tsconfig-paths/register", "src/server.ts"],
    {
      cwd: BACKEND_DIR,
      detached: true,
      env: {
        ...process.env,
        NODE_ENV: "development",
        PORT: String(BACKEND_PORT),
        MONGO_URI,
        REDIS_URL: process.env.PW_REDIS_URL || "redis://127.0.0.1:6379",
        REDIS_KEY_PREFIX: "chatx-e2e:",
        UPLOAD_DIR: tempUploadDir,
        FRONTEND_URL: BASE_URL,
        RATE_LIMIT_ENABLED: "false",
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: "1025",
        SMTP_SECURE: "false",
        SMTP_USER: "",
        SMTP_PASS: "",
        EMAIL_FROM: "ChatX <no-reply@chatx.local>",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  backendProc.stdout?.on("data", (d) => {
    backendLogs += String(d);
  });
  backendProc.stderr?.on("data", (d) => {
    backendLogs += String(d);
  });

  let viteLogs = "";
  const viteProc = spawn(
    "npx",
    ["vite", "--host", "127.0.0.1", "--port", String(CLIENT_PORT), "--strictPort"],
    {
      cwd: CLIENT_DIR,
      detached: true,
      env: {
        ...process.env,
        VITE_PROXY_TARGET: BACKEND_URL,
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  viteProc.stdout?.on("data", (d) => {
    viteLogs += String(d);
  });
  viteProc.stderr?.on("data", (d) => {
    viteLogs += String(d);
  });

  let cleaned = false;
  const cleanup = async () => {
    if (cleaned) return;
    cleaned = true;
    await stopProcessGroup(viteProc);
    await stopProcessGroup(backendProc);
    await clearMailpit();
    try {
      await dropTestDatabase();
    } catch {
      // ignore if already dropped
    }
    try {
      const redisFlush = [
        'const Redis = require("ioredis");',
        '(async () => {',
        '  const r = new Redis("redis://127.0.0.1:6379", { lazyConnect: true, connectTimeout: 1000 });',
        '  r.on("error", () => {});',
        '  await r.connect();',
        '  const keys = await r.keys("chatx-e2e:*");',
        '  if (keys.length) await r.del(...keys);',
        '  await r.quit();',
        '})().catch(() => {});',
      ].join("\n");
      execFileSync("node", ["-e", redisFlush], { cwd: BACKEND_DIR, stdio: "ignore" });
    } catch {
      // ignore if Redis unavailable
    }
    await fs.promises
      .rm(tempUploadDir, { recursive: true, force: true })
      .catch(() => {});
    await fs.promises
      .rm(tempFixtureDir, { recursive: true, force: true })
      .catch(() => {});
    // Remove test-results directory if completely empty after a clean run
    const resultsDir = path.join(CLIENT_DIR, "test-results");
    try {
      const remaining = await fs.promises.readdir(resultsDir);
      if (remaining.length === 0) {
        await fs.promises.rmdir(resultsDir);
      }
    } catch {
      // test-results not created or still holds failure traces
    }
  };

  try {
    await waitForHttp(`${BACKEND_URL}/health`, 35_000, "backend server", backendProc);
    await waitForHttp(`${BASE_URL}/auth/login`, 35_000, "Vite client server", viteProc);
  } catch (err) {
    await cleanup();
    throw new Error(
      `${err instanceof Error ? err.message : String(err)}\n--- Backend logs ---\n${backendLogs}\n--- Vite logs ---\n${viteLogs}`
    );
  }

  return cleanup;
}
