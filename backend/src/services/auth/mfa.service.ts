import crypto from "crypto";
import { RequestInfo } from "@/@types/global";
import { env } from "@/config/env.config";
import { User, UserDocument } from "@/models/user.model";
import { MfaLoginSchemaType } from "@/schema/auth.schema";
import {
  generate2FAOtpTemplate,
  TwoFAOtpSubject,
} from "@/templates/email-templates";
import { BadRequestError } from "@/utils/app-error";
import { sendEmail } from "@/utils/email";
import { verifyJWT } from "@/utils/jwt";
import {
  EMAIL_OTP_TTL_MS,
  verifyAndConsumeEmailOtp,
  verifyTotpWithReplayGuard,
} from "@/utils/mfa";
import { issueSessionAndTokens } from "./session.service";

function verifyMfaTokenSubject(mfaToken: string): string {
  try {
    const decoded = verifyJWT(mfaToken, env.JWT.ACCESS_TOKEN_SECRET);
    if ((decoded as any).purpose !== "mfa_verification") {
      throw new Error("Invalid token purpose");
    }
    return decoded.sub;
  } catch {
    throw new BadRequestError(
      "Invalid or expired MFA token",
      "INVALID_MFA_TOKEN",
    );
  }
}

/** Generates and emails a 6-digit MFA login OTP when the MFA token is valid and Email 2FA is enabled. */
export async function sendMfaOtp(
  mfaToken: string,
): Promise<{ message: string }> {
  const userId = verifyMfaTokenSubject(mfaToken);

  const user = await User.findById(userId);
  if (!user || !user.twoFactorEmailEnabled) {
    throw new BadRequestError(
      "User not found or Email 2FA is not enabled",
      "BAD_REQUEST",
    );
  }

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

  return { message: "OTP sent successfully to your email." };
}

/** Completes an MFA-gated login using TOTP or Email OTP and issues session tokens. */
export async function verifyMfaLogin(
  data: MfaLoginSchemaType,
  requestInfo: RequestInfo | undefined,
): Promise<{
  accessToken: string;
  refreshToken: string;
  user: UserDocument;
  expiresAt: Date;
}> {
  const { mfaToken, code, method } = data;
  const userId = verifyMfaTokenSubject(mfaToken);

  const user = await User.findById(userId);
  if (!user || !user.twoFactorEnabled) {
    throw new BadRequestError(
      "User not found or 2FA not enabled",
      "BAD_REQUEST",
    );
  }

  if (method === "totp") {
    if (!user.twoFactorTotpEnabled || !user.twoFactorSecret) {
      throw new BadRequestError(
        "TOTP is not enabled for this user",
        "BAD_REQUEST",
      );
    }
    verifyTotpWithReplayGuard(user, user.twoFactorSecret, code);
  } else if (method === "email") {
    if (!user.twoFactorEmailEnabled || !user.twoFactorEmailOtp) {
      throw new BadRequestError(
        "Email OTP is not enabled or not requested",
        "BAD_REQUEST",
      );
    }
    await verifyAndConsumeEmailOtp(user, code);
  } else {
    throw new BadRequestError("Invalid MFA method", "BAD_REQUEST");
  }

  return await issueSessionAndTokens(user, requestInfo);
}
