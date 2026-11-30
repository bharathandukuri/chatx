import { env } from "@/config/env.config";
import { emitToUser } from "@/socket";
import { SessionSubDocument, User, UserDocument } from "@/models/user.model";
import {
  EmailVerificationSubject,
  ForgotPasswordSubject,
  generate2FAOtpTemplate,
  generateEmailVerificationTemplate,
  generateForgotPasswordTemplate,
  TwoFAOtpSubject,
} from "@/templates/email-templates";
import {
  BadRequestError,
  ConflictError,
  InternalServerError,
  UnauthorizedError,
} from "@/utils/app-error";
import { isExpired, parseDate } from "@/utils/date-time";
import { sendEmail } from "@/utils/email";
import { compareHashedToken, compareValue, hashToken } from "@/utils/hash";
import {
  generateAccessToken,
  generateJWT,
  generateRefreshToken,
  verifyJWT,
  verifyRefreshToken,
} from "@/utils/jwt";
import { verifyAndConsumeEmailOtp, verifyTotpWithReplayGuard } from "@/utils/mfa";
import {
  generateVerificationToken,
  VerificationTokenTypes,
  verifyVerificationToken,
} from "@/utils/verificationToken";
import crypto from "crypto";
import {
  LoginSchemaType,
  MfaLoginSchemaType,
  RegisterSchemaType,
  ResetPasswordSchemaType,
} from "@/schema/auth.schema";
import { RequestInfo } from "@/@types/global";

const MAX_ACTIVE_SESSIONS = 5;
const REFRESH_GRACE_WINDOW_MS = 30 * 1000;
const EMAIL_OTP_TTL_MS = 10 * 60 * 1000;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function buildEmailVerificationLink(token: string): string {
  return `${env.FRONTEND_URL}/auth/verify-email?token=${encodeURIComponent(token)}`;
}

async function issueSessionAndTokens(
  user: UserDocument,
  requestInfo: RequestInfo | undefined,
): Promise<{
  accessToken: string;
  refreshToken: string;
  user: UserDocument;
  expiresAt: Date;
}> {
  const userId = user._id.toHexString();

  // Prune expired or already-revoked sessions before enforcing active limit
  const activeSessions = user.sessions.filter(
    (s) => !s.isRevoked && !isExpired(s.expiresAt),
  );
  user.sessions.splice(0, user.sessions.length, ...activeSessions);

  while (user.sessions.length >= MAX_ACTIVE_SESSIONS) {
    const evicted = user.sessions.shift();
    if (evicted?._id) {
      emitToUser(userId, "session:revoked", {
        sessionId: evicted._id.toHexString(),
      });
    }
  }

  const expiresAt = parseDate(env.JWT.REFRESH_TOKEN_EXPIRES_IN);
  const sessionCount = user.sessions.push({
    ...requestInfo,
    expiresAt,
  });

  const session: SessionSubDocument = user.sessions[sessionCount - 1];
  const sessionId = session._id.toHexString();

  const accessToken = generateAccessToken(userId, sessionId);
  const refreshToken = generateRefreshToken(userId, sessionId);

  session.token = hashToken(refreshToken);

  await user.save();

  return { accessToken, refreshToken, user, expiresAt };
}

export async function registerUser(data: RegisterSchemaType) {
  const { name, password } = data;
  const email = normalizeEmail(data.email);

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new BadRequestError("Email already exists", "EMAIL_ALREADY_EXISTS");
  }

  const verificationToken = generateVerificationToken(
    email,
    VerificationTokenTypes.EMAIL_VERIFICATION,
  );
  const verificationLink = buildEmailVerificationLink(verificationToken);

  const newUser = await User.create({
    name: name.trim(),
    email,
    password,
    lastEmailVerificationToken: verificationToken,
  });

  try {
    await sendEmail(
      email,
      EmailVerificationSubject,
      generateEmailVerificationTemplate(newUser.name, email, verificationLink),
    );
  } catch (err) {
    await User.findByIdAndDelete(newUser._id).catch(() => {});
    throw new InternalServerError(
      "Could not send verification email. Please try registering again.",
      "EMAIL_SENDING_FAILED",
      err,
    );
  }

  return newUser;
}

export async function verifyEmail(
  token: string,
): Promise<{ alreadyVerified: boolean }> {
  const verification = verifyVerificationToken(
    token,
    VerificationTokenTypes.EMAIL_VERIFICATION,
  );

  if (verification.status === "invalid") {
    throw new BadRequestError(
      "Invalid or missing token",
      "INVALID_VERIFICATION_TOKEN",
    );
  }

  if (verification.status === "expired") {
    throw new BadRequestError(
      "Verification link has expired. Please request a new one.",
      "VERIFICATION_TOKEN_EXPIRED",
    );
  }

  const user = await User.findOne({
    email: normalizeEmail(verification.payload.sub),
  });

  if (!user) {
    throw new BadRequestError("User not found", "USER_NOT_FOUND");
  }

  if (user.isEmailVerified) {
    return { alreadyVerified: true };
  }

  if (!(await user.compareEmailVerificationToken(token))) {
    throw new BadRequestError(
      "Invalid verification token",
      "INVALID_VERIFICATION_TOKEN",
    );
  }

  user.isEmailVerified = true;
  user.lastEmailVerificationToken = undefined;
  await user.save();

  return { alreadyVerified: false };
}

export async function resendVerification(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  const user = await User.findOne({ email });

  // Always succeed cleanly without revealing account existence or status
  if (!user || user.isEmailVerified) {
    return;
  }

  const verificationToken = generateVerificationToken(
    email,
    VerificationTokenTypes.EMAIL_VERIFICATION,
  );
  const verificationLink = buildEmailVerificationLink(verificationToken);

  user.lastEmailVerificationToken = verificationToken;
  await user.save();

  await sendEmail(
    email,
    EmailVerificationSubject,
    generateEmailVerificationTemplate(user.name, email, verificationLink),
  );
}

export async function loginUser(
  data: LoginSchemaType,
  requestInfo: RequestInfo | undefined,
): Promise<{
  mfaRequired?: boolean;
  mfaToken?: string;
  allowedMethods?: string[];
  accessToken?: string;
  refreshToken?: string;
  user?: UserDocument;
  expiresAt?: Date;
}> {
  const email = normalizeEmail(data.email);
  const { password } = data;

  const user = await User.findOne({ email });

  if (!user || !(await user.comparePassword(password))) {
    throw new UnauthorizedError(
      "Invalid email or password",
      "INVALID_CREDENTIALS",
    );
  }

  // Only disclose unverified status after password succeeds
  if (!user.isEmailVerified) {
    throw new UnauthorizedError(
      "Email is not verified. Please check your email to verify your account.",
      "EMAIL_NOT_VERIFIED",
    );
  }

  if (user.twoFactorEnabled) {
    const mfaToken = generateJWT(
      user._id.toHexString(),
      "5m",
      env.JWT.ACCESS_TOKEN_SECRET,
      { purpose: "mfa_verification" },
    );
    const allowedMethods: ("totp" | "email")[] = [];
    if (user.twoFactorTotpEnabled) allowedMethods.push("totp");
    if (user.twoFactorEmailEnabled) allowedMethods.push("email");

    return {
      mfaRequired: true,
      mfaToken,
      allowedMethods,
    };
  }

  return await issueSessionAndTokens(user, requestInfo);
}

export async function logoutUser(
  refreshToken: string | undefined,
): Promise<void> {
  if (!refreshToken) return;
  try {
    const decoded = verifyRefreshToken(refreshToken);
    const { sub, sid } = decoded;

    await User.updateOne(
      { _id: sub, "sessions._id": sid },
      {
        $set: {
          "sessions.$.isRevoked": true,
          "sessions.$.revokedAt": new Date(),
        },
      },
    );
  } catch {
    // Ignore token verification errors during logout
  }
}

export async function logoutAllUser(userId: string): Promise<void> {
  const user = await User.findById(userId);
  if (!user) return;

  const now = new Date();
  const revokedSessionIds: string[] = [];

  for (const session of user.sessions) {
    if (!session.isRevoked) {
      session.isRevoked = true;
      session.revokedAt = now;
      revokedSessionIds.push(session._id.toHexString());
    }
  }

  if (revokedSessionIds.length > 0) {
    await user.save();
    for (const sessionId of revokedSessionIds) {
      emitToUser(user._id.toHexString(), "session:revoked", { sessionId });
    }
  }
}

export async function forgotPassword(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  const user = await User.findOne({ email });

  // Generic success prevents account enumeration
  if (!user) {
    return;
  }

  const resetToken = generateVerificationToken(
    email,
    VerificationTokenTypes.PASSWORD_RESET,
  );
  const resetLink = `${env.FRONTEND_URL}/auth/reset-password?token=${encodeURIComponent(resetToken)}`;

  user.passwordResetToken = resetToken;
  await user.save();

  await sendEmail(
    email,
    ForgotPasswordSubject,
    generateForgotPasswordTemplate(user.name, resetLink),
  );
}

export async function resetPassword(
  data: ResetPasswordSchemaType,
): Promise<void> {
  const { token, password } = data;

  const verification = verifyVerificationToken(
    token,
    VerificationTokenTypes.PASSWORD_RESET,
  );

  if (verification.status === "invalid") {
    throw new BadRequestError(
      "Invalid or missing token",
      "INVALID_VERIFICATION_TOKEN",
    );
  }

  if (verification.status === "expired") {
    throw new BadRequestError(
      "Verification token has expired",
      "VERIFICATION_TOKEN_EXPIRED",
    );
  }

  const user = await User.findOne({
    email: normalizeEmail(verification.payload.sub),
  });

  if (!user || !(await user.comparePasswordResetToken(token))) {
    throw new BadRequestError(
      "Invalid or expired reset token",
      "INVALID_VERIFICATION_TOKEN",
    );
  }

  const activeSessionIds = user.sessions
    .filter((s) => !s.isRevoked)
    .map((s) => s._id.toHexString());

  user.password = password;
  user.passwordResetToken = undefined;
  user.sessions = [] as any;

  await user.save();

  for (const sessionId of activeSessionIds) {
    emitToUser(user._id.toHexString(), "session:revoked", { sessionId });
  }
}

export async function refreshTokens(
  refreshToken: string | undefined,
): Promise<{
  newAccessToken: string;
  newRefreshToken?: string;
  exp: number;
}> {
  if (!refreshToken) {
    throw new UnauthorizedError("Refresh token missing", "INVALID_SESSION");
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (error: any) {
    throw new UnauthorizedError(
      error.name === "TokenExpiredError"
        ? "Session expired"
        : "Invalid refresh token",
      "SESSION_EXPIRED",
    );
  }
  const { sub, sid, exp } = decoded;
  const incomingHash = hashToken(refreshToken);
  const newRefreshToken = generateRefreshToken(sub, sid, exp);
  const newHash = hashToken(newRefreshToken);
  const now = new Date();
  const graceExpiry = new Date(Date.now() + REFRESH_GRACE_WINDOW_MS);

  // Atomic rotation when the incoming token matches the current active session token
  const rotatedUser = await User.findOneAndUpdate(
    {
      _id: sub,
      sessions: {
        $elemMatch: {
          _id: sid,
          isRevoked: false,
          expiresAt: { $gt: now },
          token: incomingHash,
        },
      },
    },
    {
      $set: {
        "sessions.$.previousToken": incomingHash,
        "sessions.$.previousTokenExpiresAt": graceExpiry,
        "sessions.$.token": newHash,
      },
    },
    { returnDocument: "after" },
  );

  if (rotatedUser) {
    const newAccessToken = generateAccessToken(sub, sid);
    return { newAccessToken, newRefreshToken, exp };
  }

  const user = await User.findById(sub);
  if (!user) {
    throw new UnauthorizedError("User not found", "UNAUTHORIZED");
  }

  const session: SessionSubDocument | null = user.sessions.id(sid);
  if (!session || session.isRevoked || isExpired(session.expiresAt)) {
    throw new UnauthorizedError("Session expired or revoked", "SESSION_EXPIRED");
  }

  // Legacy bcrypt session migration fallback
  if (session.token?.startsWith("$2")) {
    const legacyMatch = await compareValue(refreshToken, session.token);
    if (legacyMatch) {
      const migrated = await User.findOneAndUpdate(
        {
          _id: sub,
          sessions: {
            $elemMatch: {
              _id: sid,
              isRevoked: false,
              expiresAt: { $gt: new Date() },
              token: session.token,
            },
          },
        },
        {
          $set: {
            "sessions.$.previousToken": incomingHash,
            "sessions.$.previousTokenExpiresAt": graceExpiry,
            "sessions.$.token": newHash,
          },
        },
        { returnDocument: "after" },
      );

      if (migrated) {
        return {
          newAccessToken: generateAccessToken(sub, sid),
          newRefreshToken,
          exp,
        };
      }
    }
  }

  // Parallel multi-tab refresh within 30s grace window of a just-rotated token
  if (
    session.previousToken &&
    session.previousTokenExpiresAt &&
    !isExpired(session.previousTokenExpiresAt) &&
    compareHashedToken(refreshToken, session.previousToken)
  ) {
    const newAccessToken = generateAccessToken(sub, sid);
    return { newAccessToken, exp };
  }

  // Reuse outside grace window or mismatched token: revoke session
  await User.updateOne(
    { _id: sub, "sessions._id": sid },
    {
      $set: {
        "sessions.$.isRevoked": true,
        "sessions.$.revokedAt": new Date(),
      },
    },
  );
  emitToUser(sub, "session:revoked", { sessionId: sid });

  throw new UnauthorizedError(
    "Security breach detected. Please login again.",
    "SECURITY_BREACH",
  );
}

export async function verifyEmailChange(token: string): Promise<void> {
  const verification = verifyVerificationToken(
    token,
    VerificationTokenTypes.EMAIL_CHANGE,
  );

  if (verification.status === "invalid") {
    throw new BadRequestError(
      "Invalid or missing token",
      "INVALID_VERIFICATION_TOKEN",
    );
  }

  if (verification.status === "expired") {
    throw new BadRequestError(
      "Verification token has expired",
      "VERIFICATION_TOKEN_EXPIRED",
    );
  }

  const targetEmail = normalizeEmail(verification.payload.sub);
  const user = await User.findOne({ pendingEmail: targetEmail });

  if (!user) {
    throw new BadRequestError(
      "User not found or email change request not found",
      "USER_NOT_FOUND",
    );
  }

  if (
    !user.pendingEmailVerificationExpiry ||
    isExpired(user.pendingEmailVerificationExpiry)
  ) {
    user.pendingEmail = undefined;
    user.pendingEmailVerificationToken = undefined;
    user.pendingEmailVerificationExpiry = undefined;
    await user.save();
    throw new BadRequestError(
      "Verification token has expired",
      "VERIFICATION_TOKEN_EXPIRED",
    );
  }

  if (!(await user.comparePendingEmailVerificationToken(token))) {
    throw new BadRequestError(
      "Invalid verification token",
      "INVALID_VERIFICATION_TOKEN",
    );
  }

  const emailInUse = await User.findOne({
    email: targetEmail,
    _id: { $ne: user._id },
  });
  if (emailInUse) {
    throw new ConflictError(
      "Email is already registered",
      "EMAIL_ALREADY_EXISTS",
    );
  }

  user.email = targetEmail;
  user.pendingEmail = undefined;
  user.pendingEmailVerificationToken = undefined;
  user.pendingEmailVerificationExpiry = undefined;
  user.isEmailVerified = true;
  await user.save();
}

export async function sendMfaOtp(
  mfaToken: string,
): Promise<{ message: string }> {
  let decoded;
  try {
    decoded = verifyJWT(mfaToken, env.JWT.ACCESS_TOKEN_SECRET);
    if ((decoded as any).purpose !== "mfa_verification") {
      throw new Error("Invalid token purpose");
    }
  } catch {
    throw new BadRequestError(
      "Invalid or expired MFA token",
      "INVALID_MFA_TOKEN",
    );
  }

  const user = await User.findById(decoded.sub);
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

  let decoded;
  try {
    decoded = verifyJWT(mfaToken, env.JWT.ACCESS_TOKEN_SECRET);
    if ((decoded as any).purpose !== "mfa_verification") {
      throw new Error("Invalid token purpose");
    }
  } catch {
    throw new BadRequestError(
      "Invalid or expired MFA token",
      "INVALID_MFA_TOKEN",
    );
  }

  const user = await User.findById(decoded.sub);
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
