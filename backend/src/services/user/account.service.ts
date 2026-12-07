import { env } from "@/config/env.config";
import { Conversation } from "@/models/conversation.model";
import { Report } from "@/models/report.model";
import { User } from "@/models/user.model";
import {
  deleteConversationCascade,
  removeUserFromGroupConversation,
} from "@/services/conversation";
import {
  invalidateUserBlocksCache,
  invalidateUserProfileCache,
  invalidateUserSessionsCache,
  invalidateUserTwoFactorCache,
} from "@/services/cache.service";
import { clearUserPresence } from "@/services/presence.service";
import { emitToUser } from "@/socket";
import { getFileStorageKey, storage } from "@/storage";
import {
  EmailChangeSubject,
  generateEmailChangeTemplate,
} from "@/templates/email-templates";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/utils/app-error";
import { sendEmail } from "@/utils/email";
import {
  generateVerificationToken,
  VerificationTokenTypes,
} from "@/utils/verificationToken";
import { findUserByUsernameInsensitive } from "./shared";

/** Updates the user's password and revokes all other active sessions. */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  currentSessionId?: string,
): Promise<void> {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  const isPasswordValid = await user.comparePassword(currentPassword);
  if (!isPasswordValid) {
    throw new BadRequestError(
      "Invalid current password",
      "INVALID_CREDENTIALS",
    );
  }

  user.password = newPassword;

  const now = new Date();
  const revokedSessionIds: string[] = [];
  for (const session of user.sessions) {
    const sid = session._id.toHexString();
    if (!session.isRevoked && (!currentSessionId || sid !== currentSessionId)) {
      session.isRevoked = true;
      session.revokedAt = now;
      revokedSessionIds.push(sid);
    }
  }

  await user.save();
  await invalidateUserSessionsCache(userId);

  for (const sessionId of revokedSessionIds) {
    emitToUser(user._id.toHexString(), "session:revoked", { sessionId });
  }
}

/** Verifies password and updates the user's username after checking case-insensitive uniqueness. */
export async function changeUsername(
  userId: string,
  newUsername: string,
  currentPassword: string,
): Promise<{ user: any }> {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  const isPasswordValid = await user.comparePassword(currentPassword);
  if (!isPasswordValid) {
    throw new BadRequestError("Invalid password", "INVALID_CREDENTIALS");
  }

  const normalizedUsername = newUsername.trim();
  if (normalizedUsername === user.username) {
    throw new BadRequestError(
      "New username must be different from current username",
      "BAD_REQUEST",
    );
  }

  const existing = await findUserByUsernameInsensitive(
    normalizedUsername,
    user._id.toString(),
  );
  if (existing) {
    throw new ConflictError("Username is already taken", "USERNAME_TAKEN");
  }

  const previousUsername = user.username;
  user.username = normalizedUsername;
  await user.save();
  await invalidateUserProfileCache(userId, [previousUsername, normalizedUsername]);

  return { user };
}

const GENERIC_EMAIL_CHANGE_RESPONSE = {
  message:
    "Verification link sent to your new email. Please verify it to complete the change.",
};

/** Initiates an email address change by storing a pending verification token and emailing the new address. */
export async function changeEmail(
  userId: string,
  newEmail: string,
  currentPassword: string,
): Promise<{ message: string }> {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  const isPasswordValid = await user.comparePassword(currentPassword);
  if (!isPasswordValid) {
    throw new BadRequestError("Invalid password", "INVALID_CREDENTIALS");
  }

  const targetEmail = newEmail.toLowerCase().trim();
  if (targetEmail === user.email.toLowerCase()) {
    throw new BadRequestError(
      "New email must be different from current email",
      "BAD_REQUEST",
    );
  }

  // Return the same generic response when an address is already registered to prevent account enumeration
  const existingUser = await User.findOne({ email: targetEmail });
  if (existingUser) {
    return GENERIC_EMAIL_CHANGE_RESPONSE;
  }

  const verificationToken = generateVerificationToken(
    targetEmail,
    VerificationTokenTypes.EMAIL_CHANGE,
  );

  user.pendingEmail = targetEmail;
  user.pendingEmailVerificationToken = verificationToken;
  user.pendingEmailVerificationExpiry = new Date(Date.now() + 60 * 60 * 1000);

  await user.save();

  const verificationLink = `${env.FRONTEND_URL}/auth/verify-email-change?token=${encodeURIComponent(verificationToken)}`;

  await sendEmail(
    targetEmail,
    EmailChangeSubject,
    generateEmailChangeTemplate(user.name, targetEmail, verificationLink),
  );

  return GENERIC_EMAIL_CHANGE_RESPONSE;
}

/**
 * Deletes an account and cleans up its sessions, DMs, group memberships, block references, reports,
 * presence, and avatar in an idempotent order where the User record is removed last.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const user = await User.findById(userId);

  const activeSessionIds = (user?.sessions ?? [])
    .filter((s) => !s.isRevoked && s._id)
    .map((s) => s._id.toString());

  if (user && activeSessionIds.length > 0) {
    const now = new Date();
    for (const session of user.sessions) {
      if (!session.isRevoked) {
        session.isRevoked = true;
        session.revokedAt = now;
      }
    }
    await user.save();

    for (const sessionId of activeSessionIds) {
      emitToUser(userId, "session:revoked", { sessionId });
    }
  }

  const userConversations = await Conversation.find({ participants: userId });
  for (const conversation of userConversations) {
    if (conversation.isGroup) {
      await removeUserFromGroupConversation(conversation, userId);
    } else {
      await deleteConversationCascade(
        conversation._id.toString(),
        conversation,
      );
    }
  }

  await Promise.all([
    User.updateMany(
      { blockedUsers: userId },
      { $pull: { blockedUsers: userId } },
    ),
    Report.deleteMany({
      $or: [{ reporterId: userId }, { reportedUserId: userId }],
    }),
  ]);

  clearUserPresence(userId);

  const avatarKey = getFileStorageKey(user?.avatar);
  if (avatarKey) {
    await storage.delete(avatarKey);
  }

  const deletedUsername = user?.username;
  if (user) {
    await User.deleteOne({ _id: userId });
  }

  await Promise.all([
    invalidateUserProfileCache(userId, [deletedUsername]),
    invalidateUserBlocksCache(userId),
    invalidateUserSessionsCache(userId),
    invalidateUserTwoFactorCache(userId),
  ]);
}
