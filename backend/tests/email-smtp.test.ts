import { afterEach, describe, expect, it, vi } from "vitest";
import { parseEmailEnv } from "@/config/env.config";
import {
  generate2FAOtpTemplate,
  generateEmailChangeTemplate,
  generateEmailVerificationTemplate,
  generateForgotPasswordTemplate,
} from "@/templates/email-templates";
import { AppError, ERROR_CODES } from "@/utils/app-error";
import {
  captureTestEmails,
  clearTestEmailObservers,
  createEmailTransporterForConfig,
  htmlToPlainText,
  resetEmailTransporterForTests,
  sendEmail,
  setEmailTransportForTests,
} from "@/utils/email";

describe("SMTP email configuration and delivery", () => {
  afterEach(() => {
    clearTestEmailObservers();
    resetEmailTransporterForTests();
    vi.restoreAllMocks();
  });

  it("parses SMTP ports, derives SMTP_SECURE from port, and enforces required production vars without leaking secrets", () => {
    // Default port 587 -> STARTTLS (secure=false)
    const devDefault = parseEmailEnv({}, "development");
    expect(devDefault.SMTP_PORT).toBe(587);
    expect(devDefault.SMTP_SECURE).toBe(false);
    expect(devDefault.EMAIL_FROM).toBe("ChatX <no-reply@chatx.local>");

    // Implicit TLS port 465 -> derives secure=true when SMTP_SECURE is unset
    const implicitTls = parseEmailEnv({ SMTP_PORT: "465" }, "development");
    expect(implicitTls.SMTP_PORT).toBe(465);
    expect(implicitTls.SMTP_SECURE).toBe(true);

    // Explicit SMTP_SECURE overrides port derivation
    const explicitOverride = parseEmailEnv(
      { SMTP_PORT: "465", SMTP_SECURE: "false" },
      "development",
    );
    expect(explicitOverride.SMTP_SECURE).toBe(false);

    // Invalid port or boolean value throws clearly
    expect(() => parseEmailEnv({ SMTP_PORT: "not-a-port" }, "development")).toThrow(
      /SMTP_PORT/,
    );
    expect(() => parseEmailEnv({ SMTP_PORT: "70000" }, "development")).toThrow(
      /SMTP_PORT/,
    );
    expect(() => parseEmailEnv({ SMTP_SECURE: "sometimes" }, "development")).toThrow(
      /SMTP_SECURE/,
    );

    // Production refuses startup if required fields are missing and never echoes secrets
    const secretPass = "SuperSecretSmtpPass_NeverLogMe!";
    let caughtMessage = "";
    try {
      parseEmailEnv({ SMTP_PASS: secretPass }, "production");
    } catch (err) {
      caughtMessage = (err as Error).message;
    }
    expect(caughtMessage).toContain("SMTP_HOST");
    expect(caughtMessage).toContain("SMTP_USER");
    expect(caughtMessage).toContain("EMAIL_FROM");
    expect(caughtMessage).not.toContain(secretPass);

    // Complete production config parses cleanly
    const prod = parseEmailEnv(
      {
        SMTP_HOST: "smtp.sendprovider.example",
        SMTP_PORT: "587",
        SMTP_USER: "apikey-user",
        SMTP_PASS: secretPass,
        EMAIL_FROM: "ChatX <no-reply@chat.example.com>",
        EMAIL_REPLY_TO: "support@chat.example.com",
      },
      "production",
    );
    expect(prod).toEqual({
      SMTP_HOST: "smtp.sendprovider.example",
      SMTP_PORT: 587,
      SMTP_SECURE: false,
      SMTP_USER: "apikey-user",
      SMTP_PASS: secretPass,
      EMAIL_FROM: "ChatX <no-reply@chat.example.com>",
      EMAIL_REPLY_TO: "support@chat.example.com",
    });
  });

  it("builds readable plain-text alternatives keeping links and OTP codes intact via jsonTransport", async () => {
    const { emails } = captureTestEmails();
    const verifyUrl = "https://chat.example.com/auth/verify-email?token=verify_tok_123";
    const resetUrl = "https://chat.example.com/auth/reset-password?token=reset_tok_456";
    const changeUrl = "https://chat.example.com/auth/verify-email-change?token=chg_tok_789";

    await sendEmail(
      "alice@example.com",
      "Verify",
      generateEmailVerificationTemplate("Alice <Admin>", "alice@example.com", verifyUrl),
    );
    await sendEmail(
      "alice@example.com",
      "Reset",
      generateForgotPasswordTemplate("Alice", resetUrl),
    );
    await sendEmail(
      "alice@example.com",
      "Change Email",
      generateEmailChangeTemplate("Alice", "alice2@example.com", changeUrl),
    );
    await sendEmail(
      "alice@example.com",
      "2FA Code",
      generate2FAOtpTemplate("Alice", "849302"),
    );

    expect(emails).toHaveLength(4);
    expect(emails[0].text).toContain(verifyUrl);
    expect(emails[0].text).not.toContain("<style>");
    expect(emails[0].text).not.toContain("font-family:");
    expect(emails[1].text).toContain(resetUrl);
    expect(emails[2].text).toContain(changeUrl);
    expect(emails[3].text).toContain("849302");

    // Verify htmlToPlainText handles button + raw URL cleanly without script/style noise
    const converted = htmlToPlainText(
      `<style>body{color:red}</style><p>Hello <strong>Team &amp; Co</strong></p><a href="https://a.example/x?k=1&amp;v=2">Open Link</a>`,
    );
    expect(converted).toBe("Hello Team & Co\nOpen Link: https://a.example/x?k=1&v=2");
  });

  it("retries once on transient errors and does not retry on permanent 5xx authentication errors", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});

    // 1. Transient socket timeout succeeds on retry attempt #2
    const sendTransientSuccess = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }))
      .mockResolvedValueOnce({ messageId: "<retry-ok@chatx.local>" });
    setEmailTransportForTests({ sendMail: sendTransientSuccess });

    await sendEmail("user@example.com", "Subject", "<p>Hi</p>", { retryDelayMs: 0 });
    expect(sendTransientSuccess).toHaveBeenCalledTimes(2);

    // 2. Transient 421 error retries once then throws safe AppError
    const sendTransientFail = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("Try again later"), { responseCode: 421 }));
    setEmailTransportForTests({ sendMail: sendTransientFail });

    await expect(
      sendEmail("user@example.com", "Subject", "<p>Hi</p>", { retryDelayMs: 0 }),
    ).rejects.toMatchObject({
      errorCode: ERROR_CODES.EMAIL_SENDING_FAILED,
    });
    expect(sendTransientFail).toHaveBeenCalledTimes(2);

    // 3. Permanent 535 auth failure never retries (only 1 call)
    const sendPermanentFail = vi.fn().mockRejectedValue(
      Object.assign(new Error("535 Invalid credentials"), {
        code: "EAUTH",
        responseCode: 535,
      }),
    );
    setEmailTransportForTests({ sendMail: sendPermanentFail });

    await expect(
      sendEmail("user@example.com", "Subject", "<p>Hi</p>", { retryDelayMs: 0 }),
    ).rejects.toMatchObject({
      errorCode: ERROR_CODES.EMAIL_SENDING_FAILED,
    });
    expect(sendPermanentFail).toHaveBeenCalledTimes(1);
  });

  it("logs only recipient domain, messageId, or failure code (never tokens, links, OTPs, or bodies)", async () => {
    const infoLogs: string[] = [];
    const errorLogs: string[] = [];
    vi.spyOn(console, "info").mockImplementation((...args) => {
      infoLogs.push(args.map(String).join(" "));
    });
    vi.spyOn(console, "error").mockImplementation((...args) => {
      errorLogs.push(args.map(String).join(" "));
    });

    const secretToken = "verif_secret_token_xyz_9988";
    const secretLink = `https://chat.example.com/auth/verify-email?token=${secretToken}`;
    const secretOtp = "619482";

    await sendEmail(
      "private.user@acme-corp.example",
      "Secret Test",
      `<p>Link: ${secretLink} OTP: ${secretOtp}</p>`,
    );

    const failTransport = {
      sendMail: vi.fn().mockRejectedValue(
        Object.assign(new Error(`Auth fail with token ${secretToken}`), {
          code: "EAUTH",
          responseCode: 535,
        }),
      ),
    };
    setEmailTransportForTests(failTransport);
    await expect(
      sendEmail(
        "private.user@acme-corp.example",
        "Secret Fail",
        `<p>Code ${secretOtp}</p>`,
        { retryDelayMs: 0 },
      ),
    ).rejects.toThrow();

    const combinedLogs = [...infoLogs, ...errorLogs].join("\n");
    expect(combinedLogs).toContain("domain=acme-corp.example");
    expect(combinedLogs).toContain("code=EAUTH");
    expect(combinedLogs).not.toContain("private.user");
    expect(combinedLogs).not.toContain(secretToken);
    expect(combinedLogs).not.toContain(secretLink);
    expect(combinedLogs).not.toContain(secretOtp);
  });

  it("uses DEV ONLY log-only transport in development when SMTP_HOST is unset without network connections", async () => {
    const infoLogs: string[] = [];
    vi.spyOn(console, "info").mockImplementation((...args) => {
      infoLogs.push(args.map(String).join(" "));
    });

    const devTransport = createEmailTransporterForConfig(
      {
        SMTP_HOST: undefined,
        SMTP_PORT: 587,
        SMTP_SECURE: false,
        EMAIL_FROM: "ChatX <no-reply@chatx.local>",
      },
      "development",
    );
    setEmailTransportForTests(devTransport);

    await sendEmail(
      "dev.user@example.org",
      "Verify Dev Account",
      `<p>Verify: <a href="http://localhost:5173/auth/verify-email?token=dev123">Click</a></p>`,
    );

    expect(infoLogs.some((line) => line.includes("[Email][DEV ONLY]"))).toBe(true);
    expect(infoLogs.some((line) => line.includes("Verify Dev Account"))).toBe(true);
    expect(
      infoLogs.some((line) =>
        line.includes("http://localhost:5173/auth/verify-email?token=dev123"),
      ),
    ).toBe(true);
  });
});
