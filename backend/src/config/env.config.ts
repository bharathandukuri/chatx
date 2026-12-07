import { DEFAULT_MAX_FILE_SIZE_MB } from "@/config/attachment-rules";
import { validateTime } from "@/utils/date-time";
import { getEnv } from "@/utils/get-env";

export type ParsedEmailConfig = {
  SMTP_HOST?: string;
  SMTP_PORT: number;
  SMTP_SECURE: boolean;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  EMAIL_FROM: string;
  EMAIL_REPLY_TO?: string;
};

const TRUE_VALUES = new Set(["true", "1", "yes"]);
const FALSE_VALUES = new Set(["false", "0", "no"]);

/**
 * Parses and validates SMTP + email identity environment variables.
 * - Defaults SMTP_PORT to 587 and derives SMTP_SECURE from the port (true for 465).
 * - Requires SMTP_HOST, SMTP_USER, SMTP_PASS, and EMAIL_FROM in production without logging secrets.
 */
export function parseEmailEnv(
  source: Record<string, string | undefined>,
  nodeEnv: string = source.NODE_ENV?.trim() || "development",
): ParsedEmailConfig {
  const smtpHost = source.SMTP_HOST?.trim() || undefined;
  const rawPort = source.SMTP_PORT?.trim();
  const smtpPort = rawPort ? Number(rawPort) : 587;
  if (
    rawPort &&
    (!/^\d+$/.test(rawPort) ||
      !Number.isInteger(smtpPort) ||
      smtpPort < 1 ||
      smtpPort > 65535)
  ) {
    throw new Error(
      "Invalid SMTP_PORT value. Expected an integer between 1 and 65535.",
    );
  }

  const rawSecure = source.SMTP_SECURE?.trim().toLowerCase();
  let smtpSecure: boolean;
  if (!rawSecure) {
    smtpSecure = smtpPort === 465;
  } else if (TRUE_VALUES.has(rawSecure)) {
    smtpSecure = true;
  } else if (FALSE_VALUES.has(rawSecure)) {
    smtpSecure = false;
  } else {
    throw new Error("Invalid SMTP_SECURE value. Expected true or false.");
  }

  const smtpUser = source.SMTP_USER?.trim() || undefined;
  const smtpPass =
    source.SMTP_PASS !== undefined && source.SMTP_PASS.length > 0
      ? source.SMTP_PASS
      : undefined;
  const emailFrom = source.EMAIL_FROM?.trim() || undefined;
  const emailReplyTo = source.EMAIL_REPLY_TO?.trim() || undefined;

  if (nodeEnv === "production") {
    const missing: string[] = [];
    if (!smtpHost) missing.push("SMTP_HOST");
    if (!smtpUser) missing.push("SMTP_USER");
    if (!smtpPass) missing.push("SMTP_PASS");
    if (!emailFrom) missing.push("EMAIL_FROM");

    if (missing.length > 0) {
      throw new Error(
        `Missing required production email configuration: ${missing.join(", ")}`,
      );
    }
  }

  return {
    SMTP_HOST: smtpHost,
    SMTP_PORT: smtpPort,
    SMTP_SECURE: smtpSecure,
    SMTP_USER: smtpUser,
    SMTP_PASS: smtpPass,
    EMAIL_FROM: emailFrom ?? "ChatX <no-reply@chatx.local>",
    EMAIL_REPLY_TO: emailReplyTo,
  };
}

const resolvedNodeEnv = getEnv("NODE_ENV", "development");

export const env = {
  PORT: getEnv("PORT", "5000"),
  NODE_ENV: resolvedNodeEnv,
  FRONTEND_URL: getEnv("FRONTEND_URL", "http://localhost:5173").replace(
    /\/+$/,
    "",
  ),
  BASE_PATH: getEnv("BASE_PATH", "/api"),

  MONGO_URI: getEnv("MONGO_URI"),

  JWT: {
    ACCESS_TOKEN_SECRET: getEnv("JWT_ACCESS_SECRET"),
    REFRESH_TOKEN_SECRET: getEnv("JWT_REFRESH_SECRET"),
    ACCESS_TOKEN_EXPIRES_IN: validateTime(
      getEnv("JWT_ACCESS_EXPIRES_IN", "1h"),
    ),
    REFRESH_TOKEN_EXPIRES_IN: validateTime(
      getEnv("JWT_REFRESH_EXPIRES_IN", "7d"),
    ),
  },

  EMAIL: parseEmailEnv(process.env, resolvedNodeEnv),

  VERIFICATION_TOKEN_SECRET: getEnv("VERIFICATION_TOKEN_SECRET"),
  VERIFICATION_TOKEN_EXPIRES_IN: validateTime(
    getEnv("VERIFICATION_TOKEN_EXPIRES_IN", "1h"),
  ),

  MAX_FILE_SIZE_MB: getEnv("MAX_FILE_SIZE_MB", String(DEFAULT_MAX_FILE_SIZE_MB)),
  UPLOAD_DIR: getEnv("UPLOAD_DIR", "./uploads"),
  REDIS_URL: process.env.REDIS_URL?.trim() || undefined,
  REDIS_KEY_PREFIX: getEnv("REDIS_KEY_PREFIX", "chatx:"),
  RATE_LIMIT_ENABLED:
    getEnv(
      "RATE_LIMIT_ENABLED",
      resolvedNodeEnv === "production" ? "true" : "false",
    ).toLowerCase() === "true",
} as const;
