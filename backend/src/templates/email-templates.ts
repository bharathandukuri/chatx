import { env } from "@/config/env.config";
import { timeToString } from "@/utils/date-time";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeHref(url: string): string {
  return url
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const generateEmailVerificationTemplate = (
  name: string,
  _email: string,
  verificationLink: string,
) => {
  const safeName = escapeHtml(name);
  const safeHref = escapeHref(verificationLink);
  const safeLinkText = escapeHtml(verificationLink);

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verify Your Email</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            background-color: #f4f4f4;
            margin: 0;
            padding: 0;
        }
        .container {
            max-width: 600px;
            margin: 50px auto;
            background-color: #ffffff;
            padding: 24px;
            border-radius: 8px;
            box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
        }
        h1 {
            color: #333333;
        }
        p {
            color: #555555;
            line-height: 1.6;
        }
        .button {
            display: inline-block;
            margin: 20px 0;
            padding: 12px 20px;
            background-color: #007bff;
            color: #ffffff !important;
            border-radius: 6px;
            text-decoration: none;
            font-weight: bold;
        }
        .warning {
            margin-top: 20px;
            padding: 12px;
            background-color: #fff3cd;
            color: #856404;
            border-radius: 6px;
            font-size: 14px;
        }
        .footer {
            margin-top: 30px;
            font-size: 13px;
            color: #999999;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Verify Your Email</h1>

        <p>Hello ${safeName},</p>

        <p>Thank you for registering with us! Please verify your email address by clicking the button below:</p>

        <a href="${safeHref}" class="button">Verify Email</a>

        <div class="warning">
            ⚠️ This verification link will expire in <strong>${timeToString(env.VERIFICATION_TOKEN_EXPIRES_IN)}</strong>.
        </div>

        <p>If the button doesn't work, copy and paste this link into your browser:</p>
        <p><a href="${safeHref}">${safeLinkText}</a></p>

        <p>If you did not create an account, you can safely ignore this email.</p>

        <div class="footer">
            This is an automated message, please do not reply.
        </div>
    </div>
</body>
</html>`;
};

export const generateForgotPasswordTemplate = (
  name: string,
  resetLink: string,
) => {
  const safeName = escapeHtml(name);
  const safeHref = escapeHref(resetLink);
  const safeLinkText = escapeHtml(resetLink);

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reset Your Password</title>
<style>
body {
    font-family: Arial, sans-serif;
    background-color: #f4f4f4;
    margin: 0;
    padding: 0;
}

.container {
    max-width: 600px;
    margin: 50px auto;
    background-color: #ffffff;
    padding: 24px;
    border-radius: 8px;
    box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
}

h1 {
    color: #333333;
}

p {
    color: #555555;
    line-height: 1.6;
}

.button {
    display: inline-block;
    margin: 20px 0;
    padding: 12px 20px;
    background-color: #dc3545;
    color: #ffffff !important;
    border-radius: 6px;
    text-decoration: none;
    font-weight: bold;
}

.warning {
    margin-top: 20px;
    padding: 12px;
    background-color: #fff3cd;
    color: #856404;
    border-radius: 6px;
    font-size: 14px;
}

.footer {
    margin-top: 30px;
    font-size: 13px;
    color: #999999;
}
</style>
</head>
<body>
<div class="container">
    <h1>Reset Your Password</h1>

<p>Hello ${safeName},</p>

<p>We received a request to reset your password for your ChatX account.</p>

<p>Click the button below to create a new password:</p>

<a href="${safeHref}" class="button">Reset Password</a>

<div class="warning">
            ⚠️ This password reset link will expire in
<strong>${timeToString(env.VERIFICATION_TOKEN_EXPIRES_IN)}</strong>.
</div>

<p>If the button doesn't work, copy and paste this link into your browser:</p>

<p>
<a href="${safeHref}">
    ${safeLinkText}
</a>
</p>

<p>
If you did not request a password reset, you can safely ignore this email.
    Your password will remain unchanged.
</p>

<div class="footer">
    This is an automated message, please do not reply.
</div>
</div>
</body>
</html>`;
};

export const generateEmailChangeTemplate = (
  name: string,
  newEmail: string,
  verifyLink: string,
) => {
  const safeName = escapeHtml(name);
  const safeNewEmail = escapeHtml(newEmail);
  const safeHref = escapeHref(verifyLink);
  const safeLinkText = escapeHtml(verifyLink);

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Confirm Your New Email Address</title>
    <style>
        body { font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 50px auto; background-color: #ffffff; padding: 24px; border-radius: 8px; box-shadow: 0 0 10px rgba(0, 0, 0, 0.1); }
        h1 { color: #333333; }
        p { color: #555555; line-height: 1.6; }
        .button { display: inline-block; margin: 20px 0; padding: 12px 20px; background-color: #007bff; color: #ffffff !important; border-radius: 6px; text-decoration: none; font-weight: bold; }
        .warning { margin-top: 20px; padding: 12px; background-color: #fff3cd; color: #856404; border-radius: 6px; font-size: 14px; }
        .footer { margin-top: 30px; font-size: 13px; color: #999999; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Confirm Your New Email Address</h1>
        <p>Hello ${safeName},</p>
        <p>We received a request to change your ChatX account email to <strong>${safeNewEmail}</strong>.</p>
        <p>Click the button below to confirm this change:</p>
        <a href="${safeHref}" class="button">Confirm New Email</a>
        <div class="warning">
            ⚠️ This confirmation link will expire in <strong>${timeToString(env.VERIFICATION_TOKEN_EXPIRES_IN)}</strong>.
        </div>
        <p>If the button doesn't work, copy and paste this link into your browser:</p>
        <p><a href="${safeHref}">${safeLinkText}</a></p>
        <p>If you did not request an email change, you can safely ignore this message.</p>
        <div class="footer">This is an automated message, please do not reply.</div>
    </div>
</body>
</html>`;
};

export const ForgotPasswordSubject = "Reset Your ChatX Password";

export const EmailVerificationSubject = "Please verify your email address";

export const EmailChangeSubject = "Verify your new email address";

export const generate2FAOtpTemplate = (name: string, otp: string) => {
  const safeName = escapeHtml(name);
  const safeOtp = escapeHtml(otp);

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Your 2FA Verification Code</title>
    <style>
        body { font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 50px auto; background-color: #ffffff; padding: 24px; border-radius: 8px; box-shadow: 0 0 10px rgba(0, 0, 0, 0.1); }
        h1 { color: #333333; }
        p { color: #555555; line-height: 1.6; }
        .otp-box { display: inline-block; margin: 20px 0; padding: 16px 32px; background-color: #f0f4ff; border: 2px solid #007bff; border-radius: 8px; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #007bff; font-family: monospace; }
        .warning { margin-top: 20px; padding: 12px; background-color: #fff3cd; color: #856404; border-radius: 6px; font-size: 14px; }
        .footer { margin-top: 30px; font-size: 13px; color: #999999; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Two-Factor Authentication</h1>
        <p>Hello ${safeName},</p>
        <p>Your verification code for Two-Factor Authentication on ChatX is:</p>
        <div class="otp-box">${safeOtp}</div>
        <div class="warning">⚠️ This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</div>
        <p>If you did not request this, please ignore this email and ensure your account is secure.</p>
        <div class="footer">This is an automated message, please do not reply.</div>
    </div>
</body>
</html>`;
};

export const TwoFAOtpSubject = "Your ChatX Two-Factor Authentication Code";
