import { RequestInfo } from "@/@types/global";
import { env } from "@/config/env.config";
import { User, UserDocument } from "@/models/user.model";
import {
  LoginSchemaType,
  RegisterSchemaType,
  ResetPasswordSchemaType,
} from "@/schema/auth.schema";
import {
  invalidateUserProfileCache,
  invalidateUserSessionsCache,
} from "@/services/cache.service";
import { emitToUser } from "@/socket";
import {
  EmailVerificationSubject,
  ForgotPasswordSubject,
  generateEmailVerificationTemplate,
  generateForgotPasswordTemplate,
} from "@/templates/email-templates";
import {
  BadRequestError,
  ConflictError,
  InternalServerError,
  UnauthorizedError,
} from "@/utils/app-error";
import { isExpired } from "@/utils/date-time";
import { sendEmail } from "@/utils/email";
import { generateJWT } from "@/utils/jwt";
import {
  generateVerificationToken,
  VerificationTokenTypes,
  verifyVerificationToken,
} from "@/utils/verificationToken";
import { issueSessionAndTokens } from "./session.service";

/** Canonicalizes an email address by trimming surrounding whitespace and lowercasing. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function buildEmailVerificationLink(token: string): string {
  return `${env.FRONTEND_URL}/auth/verify-email?token=${encodeURIComponent(token)}`;
}

/** Registers a new unverified user and sends the account verification email, rolling back on send failure. */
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

/** Verifies a registration email token and marks the user's email verified. */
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
    throw new BadRequestError(
      "Invalid verification token",
      "INVALID_VERIFICATION_TOKEN",
    );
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
  await invalidateUserProfileCache(user._id.toString());

  return { alreadyVerified: false };
}

/** Issues a fresh verification email if an unverified account matches the address without leaking status. */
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

/** Authenticates user credentials and either returns an MFA challenge or issues a new session. */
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

/** Generates and emails a password-reset token if an account exists for the supplied address. */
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

/** Validates a password-reset token, updates the password, and revokes all active sessions. */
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
  await invalidateUserSessionsCache(user._id.toString());

  for (const sessionId of activeSessionIds) {
    emitToUser(user._id.toHexString(), "session:revoked", { sessionId });
  }
}

/** Confirms a pending email change token after re-checking expiry and email availability. */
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
      "Invalid or expired email change request",
      "INVALID_VERIFICATION_TOKEN",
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
  await invalidateUserProfileCache(user._id.toString());
}
