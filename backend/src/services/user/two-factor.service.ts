import crypto from "crypto";
import qrcode from "qrcode";
import speakeasy from "speakeasy";
import { User } from "@/models/user.model";
import {
  generate2FAOtpTemplate,
  TwoFAOtpSubject,
} from "@/templates/email-templates";
import { BadRequestError, NotFoundError } from "@/utils/app-error";
import {
  CACHE_TTL,
  cacheKeys,
  getOrSetCache,
  invalidateUserTwoFactorCache,
} from "@/services/cache.service";
import { sendEmail } from "@/utils/email";
import {
  EMAIL_OTP_TTL_MS,
  verifyAndConsumeEmailOtp,
  verifyTotpWithReplayGuard,
} from "@/utils/mfa";

/** Starts TOTP authenticator or email-OTP 2FA setup for a user. */
export async function setup2FA(
  userId: string,
  method: "totp" | "email",
): Promise<{ qrDataUrl?: string; secret?: string; message?: string }> {
  const user = await User.findById(userId);
  if (!user) throw new NotFoundError("User not found", "USER_NOT_FOUND");

  if (method === "totp" && user.twoFactorTotpEnabled) {
    throw new BadRequestError(
      "Authenticator App 2FA is already enabled",
      "TWO_FA_ALREADY_ENABLED",
    );
  }
  if (method === "email" && user.twoFactorEmailEnabled) {
    throw new BadRequestError(
      "Email OTP 2FA is already enabled",
      "TWO_FA_ALREADY_ENABLED",
    );
  }

  if (method === "totp") {
    const secret = speakeasy.generateSecret({
      name: `ChatX (${user.email})`,
      issuer: "ChatX",
    });

    user.twoFactorTempSecret = secret.base32;
    await user.save();

    const qrDataUrl = await qrcode.toDataURL(secret.otpauth_url!);
    return { qrDataUrl, secret: secret.base32 };
  } else {
    const otp = crypto.randomInt(100000, 1000000).toString();
    const expiry = new Date(Date.now() + EMAIL_OTP_TTL_MS);

    user.twoFactorEmailOtp = otp;
    user.twoFactorEmailOtpExpiry = expiry;
    user.twoFactorEmailOtpAttempts = 0;
    await user.save();

    await sendEmail(
      user.email,
      TwoFAOtpSubject,
      generate2FAOtpTemplate(user.name, otp),
    );

    return { message: `OTP sent to ${user.email}` };
  }
}

/** Verifies a pending 2FA challenge code and enables that 2FA method on the user's account. */
export async function verify2FA(
  userId: string,
  code: string,
  method?: "totp" | "email",
): Promise<void> {
  const user = await User.findById(userId);
  if (!user) throw new NotFoundError("User not found", "USER_NOT_FOUND");

  const resolvedMethod =
    method ||
    (user.twoFactorTempSecret
      ? "totp"
      : user.twoFactorEmailOtp
        ? "email"
        : undefined);

  if (resolvedMethod === "totp") {
    if (user.twoFactorTotpEnabled) {
      throw new BadRequestError(
        "Authenticator App 2FA is already enabled",
        "TWO_FA_ALREADY_ENABLED",
      );
    }
    if (!user.twoFactorTempSecret) {
      throw new BadRequestError(
        "No TOTP setup in progress",
        "TWO_FA_NO_PENDING",
      );
    }

    verifyTotpWithReplayGuard(user, user.twoFactorTempSecret, code);

    user.twoFactorSecret = user.twoFactorTempSecret;
    user.twoFactorTempSecret = undefined;
    user.twoFactorTotpEnabled = true;
    user.twoFactorEnabled = true;
  } else if (resolvedMethod === "email") {
    if (user.twoFactorEmailEnabled) {
      throw new BadRequestError(
        "Email OTP 2FA is already enabled",
        "TWO_FA_ALREADY_ENABLED",
      );
    }
    if (!user.twoFactorEmailOtp) {
      throw new BadRequestError(
        "No Email OTP setup in progress",
        "TWO_FA_NO_PENDING",
      );
    }

    await verifyAndConsumeEmailOtp(user, code);

    user.twoFactorEmailEnabled = true;
    user.twoFactorEnabled = true;
  } else {
    throw new BadRequestError("No 2FA setup in progress", "TWO_FA_NO_PENDING");
  }

  await user.save();
  await invalidateUserTwoFactorCache(userId);
}

/** Disables the specified 2FA method (or all methods) after verifying the user's current password. */
export async function disable2FA(
  userId: string,
  currentPassword: string,
  method?: "totp" | "email",
): Promise<void> {
  const user = await User.findById(userId);
  if (!user) throw new NotFoundError("User not found", "USER_NOT_FOUND");

  if (!user.twoFactorEnabled) {
    throw new BadRequestError("2FA is not enabled", "TWO_FA_NOT_ENABLED");
  }

  const isPasswordValid = await user.comparePassword(currentPassword);
  if (!isPasswordValid) {
    throw new BadRequestError(
      "Invalid current password",
      "INVALID_CREDENTIALS",
    );
  }

  if (method === "totp") {
    user.twoFactorTotpEnabled = false;
    user.twoFactorSecret = undefined;
    user.twoFactorTempSecret = undefined;
    user.twoFactorTotpLastStep = undefined;
  } else if (method === "email") {
    user.twoFactorEmailEnabled = false;
    user.twoFactorEmailOtp = undefined;
    user.twoFactorEmailOtpExpiry = undefined;
    user.twoFactorEmailOtpAttempts = 0;
  } else {
    user.twoFactorTotpEnabled = false;
    user.twoFactorSecret = undefined;
    user.twoFactorTempSecret = undefined;
    user.twoFactorTotpLastStep = undefined;
    user.twoFactorEmailEnabled = false;
    user.twoFactorEmailOtp = undefined;
    user.twoFactorEmailOtpExpiry = undefined;
    user.twoFactorEmailOtpAttempts = 0;
  }

  user.twoFactorEnabled =
    user.twoFactorTotpEnabled || user.twoFactorEmailEnabled;
  await user.save();
  await invalidateUserTwoFactorCache(userId);
}

/** Returns the current enabled flags for overall, TOTP, and email 2FA. */
export async function get2FAStatus(
  userId: string,
): Promise<{ enabled: boolean; totpEnabled: boolean; emailEnabled: boolean }> {
  const { value } = await getOrSetCache(
    cacheKeys.userTwoFactorStatus(userId),
    CACHE_TTL.USER_2FA_SECONDS,
    async () => {
      const user = await User.findById(userId);
      if (!user) throw new NotFoundError("User not found", "USER_NOT_FOUND");

      return {
        enabled: user.twoFactorEnabled,
        totpEnabled: user.twoFactorTotpEnabled,
        emailEnabled: user.twoFactorEmailEnabled,
      };
    },
  );
  return value;
}
