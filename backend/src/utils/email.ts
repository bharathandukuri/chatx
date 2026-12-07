import nodemailer, { type SentMessageInfo, type Transport } from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import { env, type ParsedEmailConfig } from "@/config/env.config";
import { HTTP_STATUS } from "@/config/http.config";
import { AppError, ERROR_CODES } from "./app-error";

export interface EmailSendResult {
  messageId?: string;
  message?: string;
  accepted?: unknown[];
  rejected?: unknown[];
}

export interface EmailTransportLike {
  sendMail(mailOptions: Mail.Options): Promise<EmailSendResult>;
  verify?(): Promise<unknown>;
  close?(): void;
}

export interface SendEmailOptions {
  text?: string;
  retryDelayMs?: number;
}

export interface CapturedTestEmail {
  messageId: string;
  from: string;
  to: string[];
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
}

type TestEmailObserver = (email: CapturedTestEmail) => void;

const TRANSIENT_ERROR_CODES = new Set([
  "ETIMEDOUT",
  "ESOCKET",
  "ECONNRESET",
  "ECONNREFUSED",
  "EPIPE",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EAI_AGAIN",
  "EDNS",
]);

const DEFAULT_RETRY_DELAY_MS = 250;

let cachedTransporter: EmailTransportLike | null = null;
let testTransportOverride: EmailTransportLike | null = null;
const testEmailObservers = new Set<TestEmailObserver>();

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'");
}

/**
 * Converts an email HTML document to a clean plain-text alternative while
 * preserving embedded verification/reset URLs and stripping CSS blocks.
 */
export function htmlToPlainText(html: string): string {
  let output = html
    .replace(/<head[\s\S]*?<\/head>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "");

  output = output.replace(
    /<a\s+[^>]*href=(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi,
    (_match, _quote, rawHref: string, rawLabel: string) => {
      const href = decodeHtmlEntities(rawHref.trim());
      const label = decodeHtmlEntities(rawLabel.replace(/<[^>]+>/g, ""))
        .replace(/\s+/g, " ")
        .trim();
      if (!href) return label;
      if (!label || label.includes(href)) return href;
      return `${label}: ${href}`;
    },
  );

  output = output
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|h[1-6]|li|tr|blockquote)>/gi, "\n")
    .replace(/<hr\s*\/?>/gi, "\n---\n")
    .replace(/<[^>]+>/g, "");

  output = decodeHtmlEntities(output)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return output;
}

/** Extracts only the recipient domain so production logs avoid full addresses and PII. */
export function getRecipientDomain(recipient: string): string {
  const first = recipient.split(",")[0]?.trim() ?? "";
  const atIndex = first.lastIndexOf("@");
  if (atIndex === -1 || atIndex === first.length - 1) return "unknown";
  return first.slice(atIndex + 1).replace(/[>\s]+$/g, "").toLowerCase() || "unknown";
}

function extractFirstUrl(text: string): string | undefined {
  const match = text.match(/https?:\/\/[^\s"'<>]+/i);
  return match?.[0];
}

/** Classifies transient network/4xx SMTP failures eligible for a single retry. */
export function isTransientEmailError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const errObj = error as { code?: unknown; responseCode?: unknown };
  if (typeof errObj.responseCode === "number") {
    return errObj.responseCode >= 400 && errObj.responseCode < 500;
  }
  if (typeof errObj.code === "string") {
    return TRANSIENT_ERROR_CODES.has(errObj.code.toUpperCase());
  }
  return false;
}

/** Extracts a non-secret failure code string for logs and safe error responses. */
export function extractEmailErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "EMAIL_SEND_FAILED";
  const errObj = error as { code?: unknown; responseCode?: unknown };
  if (typeof errObj.code === "string" && errObj.code.trim()) {
    return errObj.code.trim();
  }
  if (typeof errObj.responseCode === "number") {
    return `SMTP_${errObj.responseCode}`;
  }
  return "EMAIL_SEND_FAILED";
}

function isLocalUnauthenticatedDevSmtp(
  config: ParsedEmailConfig,
  nodeEnv: string,
): boolean {
  const host = config.SMTP_HOST?.toLowerCase();
  return (
    nodeEnv !== "production" &&
    !config.SMTP_USER &&
    !config.SMTP_PASS &&
    (host === "127.0.0.1" || host === "localhost" || host === "::1")
  );
}

function createDevLogOnlyTransport(): EmailTransportLike {
  const devPlugin: Transport = {
    name: "chatx-dev-log-only",
    version: "1.0.0",
    send(mail, callback) {
      const toRaw = mail.data.to;
      const toStr = Array.isArray(toRaw)
        ? toRaw.map(String).join(", ")
        : String(toRaw ?? "");
      const domain = getRecipientDomain(toStr);
      const subject = String(mail.data.subject ?? "");
      const bodyText = String(mail.data.text ?? mail.data.html ?? "");
      const previewLink = extractFirstUrl(bodyText);
      const messageId = `<dev-${Date.now()}@chatx.local>`;

      console.info(
        `[Email][DEV ONLY] Email logged (not sent; SMTP_HOST unset) domain=${domain} subject=${JSON.stringify(subject)}${previewLink ? ` link=${previewLink}` : ""}`,
      );

      callback(null, {
        envelope: mail.message.getEnvelope(),
        messageId,
        accepted: [],
        rejected: [],
        pending: [],
        response: "DEV_LOG_ONLY",
      } as unknown as SentMessageInfo);
    },
  };
  return nodemailer.createTransport(devPlugin);
}

/** Creates an isolated Nodemailer transport for the given validated config and environment. */
export function createEmailTransporterForConfig(
  config: ParsedEmailConfig,
  nodeEnv: string,
): EmailTransportLike {
  if (nodeEnv === "test") {
    return nodemailer.createTransport({ jsonTransport: true });
  }

  if (!config.SMTP_HOST) {
    return createDevLogOnlyTransport();
  }

  return nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    connectionTimeout: 12_000,
    greetingTimeout: 12_000,
    socketTimeout: 15_000,
    ...(!config.SMTP_SECURE && !isLocalUnauthenticatedDevSmtp(config, nodeEnv)
      ? { requireTLS: true }
      : {}),
    tls: {
      rejectUnauthorized: true,
    },
    ...(config.SMTP_USER && config.SMTP_PASS
      ? {
          auth: {
            user: config.SMTP_USER,
            pass: config.SMTP_PASS,
          },
        }
      : {}),
  });
}

function buildTransporter(): EmailTransportLike {
  return createEmailTransporterForConfig(env.EMAIL, env.NODE_ENV);
}

export function getEmailTransporter(): EmailTransportLike {
  if (testTransportOverride) {
    return testTransportOverride;
  }
  if (!cachedTransporter) {
    cachedTransporter = buildTransporter();
  }
  return cachedTransporter;
}

/** Overrides the active email transporter during unit/integration tests. */
export function setEmailTransportForTests(
  transport: EmailTransportLike | null,
): void {
  testTransportOverride = transport;
}

/** Clears the cached singleton transporter (for test isolation). */
export function clearTestEmailObservers(): void {
  testEmailObservers.clear();
}

export function resetEmailTransporterForTests(): void {
  testTransportOverride = null;
  if (cachedTransporter?.close) {
    cachedTransporter.close();
  }
  cachedTransporter = null;
}

function formatAddressField(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object" && "address" in value) {
    const addrObj = value as { name?: string; address?: string };
    return addrObj.name
      ? `${addrObj.name} <${addrObj.address ?? ""}>`
      : (addrObj.address ?? "");
  }
  return String(value);
}

function normalizeAddressList(value: unknown): string[] {
  if (!value) return [];
  const items = Array.isArray(value) ? value : [value];
  return items.map(formatAddressField).filter(Boolean);
}

function notifyTestObservers(result: EmailSendResult): void {
  if (env.NODE_ENV !== "test" || !result.message || testEmailObservers.size === 0) {
    return;
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(result.message) as Record<string, unknown>;
  } catch {
    return;
  }

  const replyToList = normalizeAddressList(parsed.replyTo);
  const captured: CapturedTestEmail = {
    messageId: String(parsed.messageId ?? result.messageId ?? ""),
    from: formatAddressField(parsed.from),
    to: normalizeAddressList(parsed.to),
    ...(replyToList.length > 0 ? { replyTo: replyToList.join(", ") } : {}),
    subject: String(parsed.subject ?? ""),
    html: String(parsed.html ?? ""),
    text: String(parsed.text ?? ""),
  };

  for (const observer of testEmailObservers) {
    observer(captured);
  }
}

/**
 * Captures real Nodemailer `jsonTransport` envelopes in tests without mocks
 * bypassing HTML/text rendering, headers, or logging paths.
 */
export function captureTestEmails(): {
  emails: CapturedTestEmail[];
  restore: () => void;
} {
  const emails: CapturedTestEmail[] = [];
  const observer: TestEmailObserver = (email) => emails.push(email);
  testEmailObservers.add(observer);
  return {
    emails,
    restore: () => {
      testEmailObservers.delete(observer);
    },
  };
}

/** Verifies SMTP connectivity on server startup without blocking or logging secrets. */
export async function verifyEmailTransport(): Promise<boolean> {
  if (env.NODE_ENV === "test") {
    return true;
  }

  if (!env.EMAIL.SMTP_HOST) {
    console.info(
      "[Email][DEV ONLY] SMTP_HOST not configured; using log-only email transport.",
    );
    return true;
  }

  const transporter = getEmailTransporter();
  if (!transporter.verify) {
    return true;
  }

  try {
    await transporter.verify();
    console.info(
      `[Email] SMTP transport verified (host=${env.EMAIL.SMTP_HOST}, port=${env.EMAIL.SMTP_PORT}, secure=${env.EMAIL.SMTP_SECURE})`,
    );
    return true;
  } catch (error) {
    const code = extractEmailErrorCode(error);
    const logMsg = `[Email] SMTP transport verification failed (host=${env.EMAIL.SMTP_HOST}, port=${env.EMAIL.SMTP_PORT}, code=${code})`;
    if (env.NODE_ENV === "production") {
      console.error(logMsg);
    } else {
      console.warn(logMsg);
    }
    return false;
  }
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Sends a transactional email (HTML + plain-text alternative) with one automatic
 * retry on transient SMTP 4xx / socket errors and secret-safe metadata logging.
 */
export const sendEmail = async (
  to: string,
  subject: string,
  html: string,
  options?: SendEmailOptions,
): Promise<void> => {
  const transporter = getEmailTransporter();
  const domain = getRecipientDomain(to);
  const text = options?.text ?? htmlToPlainText(html);
  const retryDelayMs = options?.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  const mailOptions: Mail.Options = {
    from: env.EMAIL.EMAIL_FROM,
    ...(env.EMAIL.EMAIL_REPLY_TO ? { replyTo: env.EMAIL.EMAIL_REPLY_TO } : {}),
    to,
    subject,
    html,
    text,
  };

  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const result = await transporter.sendMail(mailOptions);
      notifyTestObservers(result);

      // Avoid double-logging when the dev log-only transport already logged the DEV ONLY line.
      if (env.NODE_ENV === "production" || env.EMAIL.SMTP_HOST || env.NODE_ENV === "test") {
        console.info(
          `[Email] Sent (domain=${domain}, messageId=${result.messageId ?? "unknown"})`,
        );
      }
      return;
    } catch (error) {
      lastError = error;
      if (attempt === 1 && isTransientEmailError(error)) {
        const transientCode = extractEmailErrorCode(error);
        console.warn(
          `[Email] Transient failure, retrying once (domain=${domain}, code=${transientCode})`,
        );
        if (retryDelayMs > 0) {
          await sleep(retryDelayMs);
        }
        continue;
      }
      break;
    }
  }

  const errorCode = extractEmailErrorCode(lastError);
  console.error(`[Email] Failed to send (domain=${domain}, code=${errorCode})`);

  throw new AppError(
    HTTP_STATUS.INTERNAL_SERVER_ERROR,
    "Failed to send email",
    ERROR_CODES.EMAIL_SENDING_FAILED,
    { code: errorCode },
  );
};
