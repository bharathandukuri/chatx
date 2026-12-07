import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";

const CLIENT_DIR = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(CLIENT_DIR, "..");
const BACKEND_DIR = path.join(REPO_ROOT, "backend");
const AXE_PATH = path.join(CLIENT_DIR, "node_modules/axe-core/axe.min.js");

const MONGO_URI = process.env.AUDIT_MONGO_URI || "mongodb://127.0.0.1:27017/chatx-test";
const BACKEND_PORT = Number(process.env.AUDIT_BACKEND_PORT || 8121);
const VITE_PORT = Number(process.env.AUDIT_CLIENT_PORT || 5191);
const BASE_URL = `http://127.0.0.1:${VITE_PORT}`;

const ALICE_EMAIL = "alice@chatx.local";
const DEMO_PASSWORD = "DemoPass123!";
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function findChromeBinary() {
  for (const candidate of [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean)) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error("Chrome/Chromium executable not found.");
}

async function waitForHttp(url, timeoutMs = 25000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry
    }
    await delay(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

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

class PageSession {
  constructor(client, sessionId, targetId, axeSource) {
    this.client = client;
    this.sessionId = sessionId;
    this.targetId = targetId;
    this.axeSource = axeSource;
  }

  async init() {
    await this.client.send("Page.enable", {}, this.sessionId);
    await this.client.send("Runtime.enable", {}, this.sessionId);
    await this.client.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    }, this.sessionId);
  }

  async setViewport(width, height, mobile = false) {
    await this.client.send(
      "Emulation.setDeviceMetricsOverride",
      { width, height, deviceScaleFactor: 2, mobile },
      this.sessionId
    );
    await delay(150);
  }

  async eval(js) {
    const res = await this.client.send(
      "Runtime.evaluate",
      { expression: `(async () => { ${js} })()`, awaitPromise: true, returnByValue: true },
      this.sessionId
    );
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  }

  async waitUntil(predicateJs, timeoutMs = 15000) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const ok = await this.eval(`return Boolean(${predicateJs});`).catch(() => false);
      if (ok) return;
      await delay(100);
    }
    throw new Error(`Timed out waiting for: ${predicateJs}`);
  }

  async goto(urlPath) {
    await this.client.send("Page.navigate", { url: `${BASE_URL}${urlPath}` }, this.sessionId);
    await this.waitUntil(`document.readyState === "complete"`).catch(() => {});
    await delay(300);
  }

  async setTheme(theme) {
    await this.eval(`
      localStorage.setItem("theme", ${JSON.stringify(theme)});
      window.dispatchEvent(new StorageEvent("storage", {
        key: "theme",
        newValue: ${JSON.stringify(theme)},
        storageArea: localStorage,
      }));
    `);
    await this.waitUntil(`
      document.documentElement.classList.contains(${JSON.stringify(theme)}) &&
      !document.documentElement.classList.contains("theme-transitions-disabled")
    `);
    await this.eval(`
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    `);
    await delay(100);
  }

  async runAxe(label) {
    await this.eval(`
      if (!window.axe) {
        ${this.axeSource}
      }
    `);
    return this.eval(`
      const results = await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] },
      });
      const runningAnims = document.getAnimations()
        .filter((a) => {
          const eff = a.effect;
          const timing = eff?.getComputedTiming?.();
          return a.playState === "running" && (timing?.iterations === Infinity || (timing?.duration || 0) > 10);
        })
        .map((a) => a.animationName || a.id || "unnamed");
      return {
        label: ${JSON.stringify(label)},
        violations: results.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.length,
          sampleTarget: v.nodes[0]?.target?.join(" ") || "",
          sampleSummary: v.nodes[0]?.failureSummary || "",
        })),
        runningAnims,
        contrastStats: (() => {
          const canvas = document.createElement("canvas");
          canvas.width = 1;
          canvas.height = 1;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          const parseCssColor = (css) => {
            if (!css || css === "none" || css === "transparent") return [0, 0, 0, 0];
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = "rgba(0,0,0,0)";
            ctx.fillStyle = css;
            ctx.fillRect(0, 0, 1, 1);
            const d = ctx.getImageData(0, 0, 1, 1).data;
            return [d[0], d[1], d[2], d[3] / 255];
          };
          const blend = (fg, bg) => {
            const a = fg[3] + bg[3] * (1 - fg[3]);
            if (a === 0) return [255, 255, 255, 1];
            return [
              (fg[0] * fg[3] + bg[0] * bg[3] * (1 - fg[3])) / a,
              (fg[1] * fg[3] + bg[1] * bg[3] * (1 - fg[3])) / a,
              (fg[2] * fg[3] + bg[2] * bg[3] * (1 - fg[3])) / a,
              a,
            ];
          };
          const lum = (rgb) => {
            const c = [rgb[0], rgb[1], rgb[2]].map((v) => {
              const s = v / 255;
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
          };
          const ratio = (c1, c2) => {
            const l1 = lum(c1);
            const l2 = lum(c2);
            return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          };
          const rootBg = blend(
            parseCssColor(getComputedStyle(document.body).backgroundColor),
            [255, 255, 255, 1]
          );
          const effectiveBg = (el) => {
            const chain = [];
            for (let cur = el; cur && cur !== document.documentElement; cur = cur.parentElement) {
              chain.push(parseCssColor(getComputedStyle(cur).backgroundColor));
            }
            let bg = rootBg;
            for (let i = chain.length - 1; i >= 0; i--) {
              if (chain[i][3] > 0) bg = blend(chain[i], bg);
            }
            return bg;
          };
          const uiFailures = [];
          let uiChecked = 0;
          for (const el of document.querySelectorAll('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), [role="switch"]')) {
            const rect = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            if (rect.width < 4 || rect.height < 4 || cs.visibility === "hidden" || cs.display === "none") continue;
            const visualEl = el.closest('[data-slot="input-group"]') || el;
            const vcs = getComputedStyle(visualEl);
            const parentBg = effectiveBg(visualEl.parentElement);
            const selfBg = blend(parseCssColor(vcs.backgroundColor), parentBg);
            const borderC = parseCssColor(vcs.borderTopColor);
            const borderW = parseFloat(vcs.borderTopWidth) || 0;
            const crSurface = ratio(selfBg, parentBg);
            const crBorder = borderW > 0 && borderC[3] > 0 ? ratio(blend(borderC, parentBg), parentBg) : 0;
            const bestBoundary = Math.max(crSurface, crBorder);
            uiChecked += 1;
            if (bestBoundary < 3 && !el.closest("header, nav")) {
              uiFailures.push({ tag: el.tagName, bestBoundary: Number(bestBoundary.toFixed(2)), aria: el.getAttribute("aria-label") || el.id || "" });
            }
          }
          // Check interactive buttons/links icon or text contrast (>= 3:1 for non-text icons / >= 4.5:1 for text)
          for (const btn of document.querySelectorAll('button:not([disabled]), a[href], [role="menuitem"]:not([disabled])')) {
            const rect = btn.getBoundingClientRect();
            const cs = getComputedStyle(btn);
            if (rect.width < 4 || rect.height < 4 || cs.visibility === "hidden" || cs.display === "none") continue;
            const bg = effectiveBg(btn);
            const fg = blend(parseCssColor(cs.color), bg);
            const cr = ratio(fg, bg);
            const hasSvgOnly = Boolean(btn.querySelector("svg")) && (btn.textContent || "").trim() === "";
            uiChecked += 1;
            if (hasSvgOnly && cr < 3) {
              uiFailures.push({ tag: "ICON_BTN", ratio: Number(cr.toFixed(2)), aria: btn.getAttribute("aria-label") || btn.title || "" });
            }
          }
          return { uiChecked, uiFailures };
        })(),
      };
    `);
  }
}

async function launchBrowser(axeSource) {
  const port = await new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      srv.close(() => resolve(typeof addr === "object" && addr ? addr.port : 0));
    });
  });

  const userDataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "chatx-a11y-"));
  const proc = spawn(
    findChromeBinary(),
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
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
  const ws = new WebSocket(versionInfo.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const client = new CdpClient(ws);
  const { browserContextId } = await client.send("Target.createBrowserContext");
  const { targetId } = await client.send("Target.createTarget", {
    url: "about:blank",
    browserContextId,
  });
  const { sessionId } = await client.send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  const page = new PageSession(client, sessionId, targetId, axeSource);
  await page.init();

  return {
    page,
    async close() {
      client.close();
      proc.kill("SIGTERM");
      await fs.promises.rm(userDataDir, { recursive: true, force: true }).catch(() => {});
    },
  };
}

async function main() {
  const strictFail = process.argv.includes("--fail-on-serious");
  const axeSource = fs.readFileSync(AXE_PATH, "utf8");

  execFileSync("npm", ["run", "sync:emoji"], { cwd: CLIENT_DIR, stdio: "inherit" });
  const seedOut = execFileSync("npm", ["run", "seed:demo"], {
    cwd: BACKEND_DIR,
    env: { ...process.env, MONGO_URI },
    encoding: "utf8",
  });
  const seedMatch = seedOut.match(/\{[\s\S]*\}/);
  const seedData = JSON.parse(seedMatch[0]);
  const dmBobId = seedData.conversations.dmBobId;
  const designGroupId = seedData.conversations.designGroupId;

  const backendProc = spawn(
    "npx",
    ["ts-node", "--files", "-r", "tsconfig-paths/register", "src/server.ts"],
    {
      cwd: BACKEND_DIR,
      detached: true,
      env: { ...process.env, PORT: String(BACKEND_PORT), MONGO_URI, FRONTEND_URL: BASE_URL },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  const viteProc = spawn(
    "npx",
    ["vite", "--host", "127.0.0.1", "--port", String(VITE_PORT), "--strictPort"],
    {
      cwd: CLIENT_DIR,
      detached: true,
      env: { ...process.env, VITE_PROXY_TARGET: `http://127.0.0.1:${BACKEND_PORT}` },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  let browser;
  try {
    await waitForHttp(`http://127.0.0.1:${BACKEND_PORT}/health`);
    await waitForHttp(`${BASE_URL}/auth/login`);

    browser = await launchBrowser(axeSource);
    const { page } = browser;

    const publicScreens = [
      { name: "login", path: "/auth/login", wait: `Boolean(document.querySelector('button[type="submit"]'))` },
      { name: "register", path: "/auth/register", wait: `Boolean(document.querySelector('button[type="submit"]'))` },
    ];
    const authScreens = [
      { name: "chat-list", path: "/chat", wait: `document.body.innerText.includes("Bob Rivera")` },
      { name: "chat-dm", path: `/chat/${dmBobId}`, wait: `document.body.innerText.includes("Looks crisp!")` },
      { name: "chat-group", path: `/chat/${designGroupId}`, wait: `document.body.innerText.includes("Design & Engineering")` },
      { name: "settings-index", path: "/settings", wait: `document.body.innerText.includes("Settings") || document.body.innerText.includes("Profile")` },
      { name: "settings-profile", path: "/settings/profile", wait: `document.body.innerText.includes("Profile")` },
      { name: "settings-sessions", path: "/settings/sessions", wait: `document.body.innerText.includes("Sessions")` },
      { name: "settings-account", path: "/settings/account", wait: `document.body.innerText.includes("Account")` },
      { name: "settings-notifications", path: "/settings/notifications", wait: `document.body.innerText.includes("Notifications")` },
      { name: "settings-appearance", path: "/settings/appearance", wait: `document.body.innerText.includes("Appearance")` },
      { name: "settings-security", path: "/settings/security", wait: `document.body.innerText.includes("Two-factor") || document.body.innerText.includes("Privacy")` },
      { name: "settings-blocked", path: "/settings/blocked", wait: `document.body.innerText.includes("Blocked users")` },
      { name: "not-found", path: "/unknown-stop5f-route", wait: `document.body.innerText.includes("Page not found")` },
    ];

    const viewports = [
      { name: "desktop", w: 1280, h: 800, mobile: false },
      { name: "mobile", w: 390, h: 844, mobile: true },
    ];
    const themes = ["light", "dark"];

    const reports = [];

    for (const screen of publicScreens) {
      for (const vp of viewports) {
        await page.setViewport(vp.w, vp.h, vp.mobile);
        await page.goto(screen.path);
        await page.waitUntil(screen.wait);
        for (const theme of themes) {
          await page.setTheme(theme);
          reports.push(await page.runAxe(`${screen.name} (${vp.name}, ${theme})`));
        }
      }
    }

    // Login once cleanly
    await page.setViewport(1280, 800, false);
    await page.goto("/auth/login");
    await page.eval(`
      const e = document.querySelector('input[type="email"]');
      const p = document.querySelector('input[type="password"]');
      const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      s.call(e, ${JSON.stringify(ALICE_EMAIL)});
      e.dispatchEvent(new Event("input", { bubbles: true }));
      s.call(p, ${JSON.stringify(DEMO_PASSWORD)});
      p.dispatchEvent(new Event("input", { bubbles: true }));
      document.querySelector('button[type="submit"]').click();
    `);
    await page.waitUntil(`window.location.pathname.startsWith("/chat") && document.body.innerText.includes("Bob Rivera")`);

    for (const screen of authScreens) {
      for (const vp of viewports) {
        await page.setViewport(vp.w, vp.h, vp.mobile);
        await page.goto(screen.path);
        await page.waitUntil(screen.wait);
        for (const theme of themes) {
          await page.setTheme(theme);
          reports.push(await page.runAxe(`${screen.name} (${vp.name}, ${theme})`));
        }
      }
    }

    // Check open details panel too
    await page.setViewport(1280, 800, false);
    await page.goto(`/chat/${dmBobId}`);
    await page.waitUntil(`document.body.innerText.includes("Looks crisp!")`);
    await page.eval(`document.querySelector('button[aria-label="Show conversation info"]')?.click()`);
    await page.waitUntil(`Boolean(document.querySelector('[aria-label="Close details panel"]'))`);
    for (const theme of themes) {
      await page.setTheme(theme);
      reports.push(await page.runAxe(`chat-dm-details (desktop, ${theme})`));
    }

    const totalByImpact = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    const uniqueRules = new Map();
    let totalRunningAnims = 0;
    let totalUiControlsChecked = 0;
    const uiControlContrastWarnings = [];

    for (const rep of reports) {
      totalRunningAnims += rep.runningAnims.length;
      if (rep.contrastStats) {
        totalUiControlsChecked += rep.contrastStats.uiChecked || 0;
        for (const f of rep.contrastStats.uiFailures || []) {
          uiControlContrastWarnings.push({ screen: rep.label, ...f });
        }
      }
      for (const v of rep.violations) {
        totalByImpact[v.impact || "minor"] = (totalByImpact[v.impact || "minor"] || 0) + v.nodes;
        const entry = uniqueRules.get(v.id) || { id: v.id, impact: v.impact, help: v.help, occurrences: 0, screens: [] };
        entry.occurrences += v.nodes;
        if (entry.screens.length < 5) entry.screens.push(`${rep.label}: ${v.sampleTarget} :: ${v.sampleSummary.replace(/\s+/g, " ").slice(0, 140)}`);
        uniqueRules.set(v.id, entry);
      }
    }

    console.log(JSON.stringify({
      screensAudited: reports.length,
      totalByImpact,
      runningAnimationsUnderReducedMotion: totalRunningAnims,
      uiControlsChecked: totalUiControlsChecked,
      uiControlContrastWarningsCount: uiControlContrastWarnings.length,
      uiControlContrastWarnings: uiControlContrastWarnings.slice(0, 10),
      rules: Array.from(uniqueRules.values()).sort((a, b) => b.occurrences - a.occurrences),
    }, null, 2));

    if (strictFail && (totalByImpact.critical > 0 || totalByImpact.serious > 0 || totalRunningAnims > 0)) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) await browser.close();
    try { process.kill(-viteProc.pid, "SIGKILL"); } catch { viteProc.kill("SIGKILL"); }
    try { process.kill(-backendProc.pid, "SIGKILL"); } catch { backendProc.kill("SIGKILL"); }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
