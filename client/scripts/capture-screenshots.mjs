import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const BASE_URL = (process.env.SCREENSHOT_BASE_URL || "http://localhost:5173").replace(/\/+$/, "");
const DEMO_EMAIL = process.env.DEMO_EMAIL || "alice@chatx.local";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "DemoPass123!";
const MUTED_CONVERSATION_ID = process.env.DEMO_MUTED_ID || "66f000000000000000000105";
const OUT_DIR = path.resolve(process.cwd(), process.env.SCREENSHOT_OUT_DIR || "screenshots");

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900, mobile: false },
  { name: "mobile", width: 390, height: 844, mobile: true },
];
const THEMES = ["light", "dark"];

const DEFAULT_SCREENS = [
  "auth-login",
  "auth-register",
  "auth-forgot-password",
  "auth-verify-email-pending",
  "chat-list",
  "chat-dm",
  "chat-group-detail",
  "settings-profile",
  "settings-account",
  "settings-notifications",
  "settings-security",
  "settings-sessions",
  "settings-appearance",
];

function parseRequestedScreens() {
  const arg = process.argv.find((a) => a.startsWith("--screens="));
  if (!arg) return new Set(DEFAULT_SCREENS);
  return new Set(
    arg
      .slice("--screens=".length)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    "Chrome/Chromium binary not found. Set CHROME_PATH to a Chrome executable."
  );
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      server.close(() => resolve(port));
    });
  });
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      }
    });
  }

  send(method, params = {}, sessionId = undefined) {
    const id = this.nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }

  close() {
    this.ws.close();
  }
}

class PageHandle {
  constructor(client, sessionId, targetId) {
    this.client = client;
    this.sessionId = sessionId;
    this.targetId = targetId;
  }

  async init() {
    await this.client.send("Page.enable", {}, this.sessionId);
    await this.client.send("Runtime.enable", {}, this.sessionId);
    await this.client.send("DOM.enable", {}, this.sessionId);
    await this.client.send("Network.enable", {}, this.sessionId);
  }

  async setViewport(vp) {
    await this.client.send(
      "Emulation.setDeviceMetricsOverride",
      {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 2,
        mobile: vp.mobile,
      },
      this.sessionId
    );
  }

  async eval(expression) {
    const res = await this.client.send(
      "Runtime.evaluate",
      {
        expression: `(async () => { ${expression} })()`,
        awaitPromise: true,
        returnByValue: true,
      },
      this.sessionId
    );
    if (res.exceptionDetails) {
      throw new Error(
        `Runtime eval error: ${res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)}`
      );
    }
    return res.result?.value;
  }

  async goto(urlPath) {
    const fullUrl = urlPath.startsWith("http") ? urlPath : `${BASE_URL}${urlPath}`;
    await this.client.send("Page.navigate", { url: fullUrl }, this.sessionId);
    await this.waitUntil(
      `document.readyState === "complete" && document.querySelectorAll('[data-slot="spinner"], .animate-spin').length === 0`,
      12000
    ).catch(() => {});
    await delay(350);
  }

  async waitUntil(predicateJs, timeoutMs = 10000) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const ok = await this.eval(`return Boolean(${predicateJs});`).catch(() => false);
      if (ok) return true;
      await delay(100);
    }
    const diag = await this.eval(`
      return {
        href: window.location.href,
        text: (document.body?.innerText || "").slice(0, 400),
      };
    `).catch(() => ({ href: "unknown", text: "" }));
    throw new Error(
      `Timed out waiting for condition: ${predicateJs}\nAt ${diag.href}: ${JSON.stringify(diag.text)}`
    );
  }

  async setTheme(theme) {
    await this.eval(`
      localStorage.setItem("theme", ${JSON.stringify(theme)});
      localStorage.setItem("muted-conversations", ${JSON.stringify(JSON.stringify([MUTED_CONVERSATION_ID]))});
      const root = document.documentElement;
      root.classList.remove("light", "dark");
      root.classList.add(${JSON.stringify(theme)});
    `);
    await delay(250);
  }

  async fillBySelector(selector, value) {
    await this.waitUntil(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    const resultValue = await this.eval(`
      const el = document.querySelector(${JSON.stringify(selector)});
      el.focus();
      const tracker = el._valueTracker;
      if (tracker) tracker.setValue("__force_reset__");
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: ${JSON.stringify(value)} }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.blur();
      return el.value;
    `);
    if (resultValue !== value) {
      throw new Error(`Failed to fill selector ${selector}: got "${resultValue}"`);
    }
    await delay(100);
  }

  async clickVisibleButtonWithText(text) {
    const clicked = await this.eval(`
      const target = Array.from(document.querySelectorAll("button"))
        .find((b) => b.offsetParent !== null && (b.textContent || "").includes(${JSON.stringify(text)}));
      if (!target) return false;
      target.click();
      return true;
    `);
    if (!clicked) {
      throw new Error(`Visible button containing "${text}" not found on page`);
    }
    await delay(350);
  }

  async capture(outputPath) {
    await this.eval(`
      const imgs = Array.from(document.querySelectorAll("img"));
      await Promise.all(imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((r) => {
          img.addEventListener("load", r, { once: true });
          img.addEventListener("error", r, { once: true });
          setTimeout(r, 2500);
        });
      }));
    `);
    await delay(200);
    const { data } = await this.client.send(
      "Page.captureScreenshot",
      { format: "png", fromSurface: true },
      this.sessionId
    );
    await fs.promises.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.promises.writeFile(outputPath, Buffer.from(data, "base64"));
    return outputPath;
  }

  async close() {
    await this.client
      .send("Target.closeTarget", { targetId: this.targetId })
      .catch(() => {});
  }
}

async function launchBrowser() {
  const chromeBin = findChromeBinary();
  const port = await findFreePort();
  const userDataDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "chatx-screenshots-")
  );

  const proc = spawn(
    chromeBin,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--hide-scrollbars",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  let versionInfo = null;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) {
        versionInfo = await res.json();
        break;
      }
    } catch {
      await delay(150);
    }
  }

  if (!versionInfo?.webSocketDebuggerUrl) {
    proc.kill("SIGKILL");
    throw new Error("Chrome DevTools debugger did not start in time.");
  }

  const ws = new WebSocket(versionInfo.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  const client = new CdpClient(ws);
  return {
    client,
    async newPage(incognito = false) {
      let browserContextId;
      if (incognito) {
        const res = await client.send("Target.createBrowserContext");
        browserContextId = res.browserContextId;
      }
      const { targetId } = await client.send("Target.createTarget", {
        url: "about:blank",
        ...(browserContextId ? { browserContextId } : {}),
      });
      const { sessionId } = await client.send("Target.attachToTarget", {
        targetId,
        flatten: true,
      });
      const page = new PageHandle(client, sessionId, targetId);
      await page.init();
      return { page, browserContextId };
    },
    async disposeBrowserContext(browserContextId) {
      if (browserContextId) {
        await client
          .send("Target.disposeBrowserContext", { browserContextId })
          .catch(() => {});
      }
    },
    async close() {
      client.close();
      proc.kill("SIGTERM");
      await fs.promises
        .rm(userDataDir, { recursive: true, force: true })
        .catch(() => {});
    },
  };
}

async function loginAsDemoUser(page) {
  await page.goto("/auth/login");
  await page.fillBySelector('input[type="email"], input[name="email"]', DEMO_EMAIL);
  await page.fillBySelector('input[type="password"]', DEMO_PASSWORD);
  await page.eval(`
    const btn = document.querySelector('button[type="submit"]');
    if (!btn) throw new Error("Login submit button not found");
    btn.click();
  `);
  await page.waitUntil(
    `window.location.pathname.startsWith("/chat") && !document.body.innerText.includes("Loading")`,
    15000
  );
  await page.waitUntil(
    `document.body.innerText.includes("Bob Rivera")`,
    15000
  );
  await delay(400);
}

async function main() {
  const requested = parseRequestedScreens();
  const captured = [];

  await fs.promises.rm(OUT_DIR, { recursive: true, force: true });
  await fs.promises.mkdir(OUT_DIR, { recursive: true });

  const browser = await launchBrowser();

  try {
    const needAuthScreens = [
      "auth-login",
      "auth-register",
      "auth-forgot-password",
      "auth-verify-email-pending",
    ].some((s) => requested.has(s));

    if (needAuthScreens) {
      const { page, browserContextId } = await browser.newPage(true);
      try {
        await page.goto("/auth/login");
        for (const theme of THEMES) {
          for (const vp of VIEWPORTS) {
            await page.setViewport(vp);
            await page.setTheme(theme);
            const dir = path.join(OUT_DIR, theme, vp.name);

            const authRoutes = [
              ["auth-login", "/auth/login"],
              ["auth-register", "/auth/register"],
              ["auth-forgot-password", "/auth/forgot-password"],
              ["auth-verify-email-pending", "/auth/verify-email-pending"],
            ];

            for (const [key, route] of authRoutes) {
              if (!requested.has(key)) continue;
              await page.goto(route);
              await delay(250);
              const file = await page.capture(path.join(dir, `${key}.png`));
              captured.push(file);
            }
          }
        }
      } finally {
        await page.close();
        await browser.disposeBrowserContext(browserContextId);
      }
    }

    const needAppScreens = [
      "chat-list",
      "chat-dm",
      "chat-group-detail",
      "settings-profile",
      "settings-account",
      "settings-notifications",
      "settings-security",
      "settings-sessions",
      "settings-appearance",
    ].some((s) => requested.has(s));

    if (needAppScreens) {
      const { page } = await browser.newPage(false);
      try {
        await page.setViewport(VIEWPORTS[0]);
        await loginAsDemoUser(page);

        for (const theme of THEMES) {
          for (const vp of VIEWPORTS) {
            await page.setViewport(vp);
            await page.setTheme(theme);
            const dir = path.join(OUT_DIR, theme, vp.name);

            if (requested.has("chat-list")) {
              await page.goto("/chat");
              await page.waitUntil(`document.body.innerText.includes("Bob Rivera")`, 12000);
              const file = await page.capture(path.join(dir, "chat-list.png"));
              captured.push(file);
            }

            if (requested.has("chat-dm")) {
              await page.goto("/chat");
              await page.waitUntil(`document.body.innerText.includes("Bob Rivera")`, 12000);
              await page.clickVisibleButtonWithText("Bob Rivera");
              await page.waitUntil(
                `document.body.innerText.includes("design-tokens-bundle.zip")`,
                12000
              );
              await delay(450);
              const file = await page.capture(path.join(dir, "chat-dm.png"));
              captured.push(file);
            }

            if (requested.has("chat-group-detail")) {
              await page.goto("/chat");
              await page.waitUntil(`document.body.innerText.includes("Messages")`, 12000);
              await page.clickVisibleButtonWithText("Groups");
              await page.waitUntil(
                `document.body.innerText.includes("Design & Engineering")`,
                12000
              );
              await page.clickVisibleButtonWithText("Design & Engineering");
              await delay(300);
              await page.eval(`
                const header = document.querySelector('main header button[aria-controls]');
                if (!header) throw new Error("Chat header detail trigger not found");
                header.click();
              `);
              await page.waitUntil(
                `document.body.innerText.includes("Participants")`,
                10000
              );
              await delay(400);
              const file = await page.capture(path.join(dir, "chat-group-detail.png"));
              captured.push(file);
            }

            const settingsScreens = [
              ["settings-profile", "/settings/profile", "Public Profile"],
              ["settings-account", "/settings/account", "Delete Account"],
              ["settings-notifications", "/settings/notifications", "Browser Permission"],
              ["settings-security", "/settings/security", "Two-Factor Authentication"],
              ["settings-sessions", "/settings/sessions", "Sessions"],
              ["settings-appearance", "/settings/appearance", "Appearance"],
            ];

            for (const [key, route, marker] of settingsScreens) {
              if (!requested.has(key)) continue;
              await page.goto(route);
              await page.waitUntil(
                `document.body.innerText.includes(${JSON.stringify(marker)})`,
                12000
              ).catch(() => {});
              await delay(300);
              const file = await page.capture(path.join(dir, `${key}.png`));
              captured.push(file);
            }
          }
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`Captured ${captured.length} screenshot(s):`);
  for (const file of captured) {
    console.log(file);
  }
}

main().catch((err) => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
