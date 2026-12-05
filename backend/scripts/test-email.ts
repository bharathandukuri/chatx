import "dotenv/config";
import { env } from "@/config/env.config";
import {
  extractEmailErrorCode,
  resetEmailTransporterForTests,
  sendEmail,
  verifyEmailTransport,
} from "@/utils/email";

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function main() {
  const recipient = process.argv[2]?.trim();

  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    console.error(
      "Usage: npm run email:test -- <recipient-email>\nRefusing to send without a valid recipient email address.",
    );
    process.exit(1);
  }

  const verified = await verifyEmailTransport();
  if (!verified) {
    console.error(
      `[email:test] SMTP verification failed (host=${env.EMAIL.SMTP_HOST ?? "unset"}, port=${env.EMAIL.SMTP_PORT}). Check logs above for failure code.`,
    );
    process.exit(1);
  }

  const timestamp = new Date().toISOString();
  const safeRecipient = escapeHtmlText(recipient);
  const subject = "[ChatX TEST EMAIL] SMTP Configuration Check";
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>ChatX Test Email</title></head>
<body>
  <h1>[TEST EMAIL] ChatX SMTP Verification</h1>
  <p>This is a clearly marked test email sent to ${safeRecipient} at ${timestamp}.</p>
  <p>Transport: ${env.EMAIL.SMTP_HOST ? `SMTP (${env.EMAIL.SMTP_HOST}:${env.EMAIL.SMTP_PORT}, secure=${env.EMAIL.SMTP_SECURE})` : "DEV ONLY log-only transport"}</p>
  <p>No action is required.</p>
</body>
</html>`;

  try {
    await sendEmail(recipient, subject, html, {
      text: `[TEST EMAIL] ChatX SMTP Verification\n\nThis is a test email sent to ${recipient} at ${timestamp}.\nTransport: ${env.EMAIL.SMTP_HOST ? `SMTP (${env.EMAIL.SMTP_HOST}:${env.EMAIL.SMTP_PORT}, secure=${env.EMAIL.SMTP_SECURE})` : "DEV ONLY log-only transport"}`,
    });
    console.info(
      `[email:test] Test email completed cleanly (from=${env.EMAIL.EMAIL_FROM}, host=${env.EMAIL.SMTP_HOST ?? "DEV_LOG_ONLY"}).`,
    );
  } catch (err) {
    const code = extractEmailErrorCode(err);
    console.error(`[email:test] Failed to send test email (code=${code}).`);
    process.exitCode = 1;
  } finally {
    resetEmailTransporterForTests();
  }
}

void main();
