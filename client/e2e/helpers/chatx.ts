import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { BASE_URL, DEMO_PASSWORD, MAILPIT_API } from "./constants";

export type SeedInfo = {
  conversations: {
    dmBobId: string;
    designGroupId: string;
    dmCarolId: string;
    mutedGroupId: string;
    dmDaveArchivedId: string;
  };
};

export function getSeedInfo(): SeedInfo {
  const raw = process.env.PW_SEED_DATA;
  if (!raw) {
    throw new Error("PW_SEED_DATA is missing; globalSetup must run seed:demo.");
  }
  return JSON.parse(raw) as SeedInfo;
}

export type RuntimeErrorTracker = {
  pageErrors: string[];
  assertNoErrors: () => void;
};

export function trackPageErrors(page: Page): RuntimeErrorTracker {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  return {
    pageErrors,
    assertNoErrors: () => {
      expect(pageErrors, "Expected zero uncaught page errors").toEqual([]);
    },
  };
}

export async function loginViaUi(
  page: Page,
  email: string,
  password = DEMO_PASSWORD
): Promise<void> {
  await page.goto(`${BASE_URL}/auth/login`);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/chat(\/|$)/);
  await expect(
    page.getByRole("heading", { name: "Messages" }).or(page.locator("#message-log"))
  ).toBeVisible();
}

export async function createSignedInSession(
  browser: Browser,
  email: string,
  password = DEMO_PASSWORD
): Promise<{ context: BrowserContext; page: Page; errors: RuntimeErrorTracker }> {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  const errors = trackPageErrors(page);
  await loginViaUi(page, email, password);
  return { context, page, errors };
}

type MailpitSummary = {
  ID: string;
  To?: Array<{ Address?: string }>;
  Subject?: string;
};

type MailpitMessageDetail = {
  HTML?: string;
  Text?: string;
};

export async function waitForVerificationLink(
  recipientEmail: string,
  timeoutMs = 15_000
): Promise<string> {
  const normalized = recipientEmail.toLowerCase();
  const started = Date.now();

  while (Date.now() - started < timeoutMs) {
    const listRes = await fetch(`${MAILPIT_API}/messages`);
    if (listRes.ok) {
      const data = (await listRes.json()) as { messages?: MailpitSummary[] };
      const match = (data.messages ?? []).find((msg) =>
        (msg.To ?? []).some((to) => to.Address?.toLowerCase() === normalized)
      );
      if (match) {
        const detailRes = await fetch(`${MAILPIT_API}/message/${match.ID}`);
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as MailpitMessageDetail;
          const haystack = `${detail.Text ?? ""}\n${detail.HTML ?? ""}`;
          const linkMatch = haystack.match(
            /https?:\/\/[^\s"'<>]+\/auth\/verify-email\?token=[^\s"'<>]+/
          );
          if (linkMatch) {
            return linkMatch[0].replace(/&amp;/g, "&");
          }
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(
    `Timed out waiting for verification email to ${recipientEmail} in Mailpit`
  );
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/** Creates a valid minimal RGBA PNG image file in the shared temporary fixture folder. */
export async function createSamplePngFile(
  filename: string,
  width = 24,
  height = 24,
  rgba: [number, number, number, number] = [37, 99, 235, 255]
): Promise<string> {
  const dir = process.env.PW_FIXTURE_DIR;
  if (!dir) {
    throw new Error("PW_FIXTURE_DIR is not initialized.");
  }

  const rowStride = 1 + width * 4;
  const raw = Buffer.alloc(rowStride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowStride;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      raw[px] = rgba[0];
      raw[px + 1] = rgba[1];
      raw[px + 2] = rgba[2];
      raw[px + 3] = rgba[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const pngBuffer = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", zlib.deflateSync(raw)),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);

  const filePath = path.join(dir, filename);
  await fs.promises.writeFile(filePath, pngBuffer);
  return filePath;
}

export async function openConversationByTitle(
  page: Page,
  title: string
): Promise<void> {
  const item = page
    .getByRole("list", { name: "Conversations" })
    .getByRole("listitem")
    .filter({ hasText: title })
    .first();
  await expect(item).toBeVisible();
  await item.getByRole("button").first().click();
  await expect(page.locator("#message-log")).toBeVisible();
}

export async function waitForExternalRequestsCheck(page: Page): Promise<() => string[]> {
  const externalUrls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (
      url.startsWith("http://") ||
      url.startsWith("https://")
    ) {
      const parsed = new URL(url);
      if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
        externalUrls.push(url);
      }
    }
  });
  return () => externalUrls;
}
