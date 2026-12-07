import speakeasy from "speakeasy";
import type { UserDocument } from "@/models/user.model";
import { BadRequestError } from "@/utils/app-error";
import { isExpired } from "@/utils/date-time";

export const EMAIL_OTP_TTL_MS = 10 * 60 * 1000;
export const MAX_EMAIL_OTP_ATTEMPTS = 5;

/**
 * Verify a 6-digit TOTP token against `secret` and reject replays from the
 * same (or earlier) 30-second time step. Caller saves `user`.
 */
export function verifyTotpWithReplayGuard(
  user: Pick<UserDocument, "twoFactorTotpLastStep">,
  secret: string,
  code: string,
): void {
  const result = speakeasy.totp.verifyDelta({
    secret,
    encoding: "base32",
    token: code,
    window: 2,
  });

  if (!result) {
    throw new BadRequestError(
      "Invalid verification code",
      "TWO_FA_INVALID_CODE",
    );
  }

  const currentStep = Math.floor(Date.now() / 1000 / 30);
  const matchedStep = currentStep + result.delta;

  if (
    user.twoFactorTotpLastStep !== undefined &&
    matchedStep <= user.twoFactorTotpLastStep
  ) {
    throw new BadRequestError(
      "This verification code has already been used. Wait for the next code.",
      "TWO_FA_INVALID_CODE",
    );
  }

  user.twoFactorTotpLastStep = matchedStep;
}

/**
 * Verify and consume a hashed 6-digit email OTP with 10-minute expiry and a
 * 5-attempt lockout before requiring a fresh OTP. Persists failed attempts and
 * lockout invalidation immediately before throwing.
 */
export async function verifyAndConsumeEmailOtp(
  user: UserDocument,
  code: string,
): Promise<void> {
  if (
    !user.twoFactorEmailOtpExpiry ||
    isExpired(user.twoFactorEmailOtpExpiry)
  ) {
    throw new BadRequestError("OTP has expired", "TWO_FA_CODE_EXPIRED");
  }

  if ((user.twoFactorEmailOtpAttempts ?? 0) >= MAX_EMAIL_OTP_ATTEMPTS) {
    user.twoFactorEmailOtp = undefined;
    user.twoFactorEmailOtpExpiry = undefined;
    user.twoFactorEmailOtpAttempts = 0;
    await user.save();
    throw new BadRequestError(
      "Too many invalid OTP attempts. Please request a new code.",
      "TWO_FA_CODE_EXPIRED",
    );
  }

  const isMatch = await user.compareTwoFactorEmailOtp(code);
  if (!isMatch) {
    const nextAttempts = (user.twoFactorEmailOtpAttempts ?? 0) + 1;
    if (nextAttempts >= MAX_EMAIL_OTP_ATTEMPTS) {
      user.twoFactorEmailOtp = undefined;
      user.twoFactorEmailOtpExpiry = undefined;
      user.twoFactorEmailOtpAttempts = 0;
      await user.save();
      throw new BadRequestError(
        "Too many invalid OTP attempts. Please request a new code.",
        "TWO_FA_CODE_EXPIRED",
      );
    }

    user.twoFactorEmailOtpAttempts = nextAttempts;
    await user.save();
    throw new BadRequestError("Invalid OTP", "TWO_FA_INVALID_CODE");
  }

  user.twoFactorEmailOtp = undefined;
  user.twoFactorEmailOtpExpiry = undefined;
  user.twoFactorEmailOtpAttempts = 0;
}
