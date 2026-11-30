import { env } from "@/config/env.config";
import { Conversation } from "@/models/conversation.model";
import { emitToUser } from "@/socket";
import { User } from "@/models/user.model";
import { Report } from "@/models/report.model";
import {
  deleteConversationCascade,
  removeUserFromGroupConversation,
} from "@/services/conversation.service";
import { clearUserPresence } from "@/services/presence.service";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/utils/app-error";
import {
  commitAvatarUpdate,
  getFileStorageKey,
  prepareAvatarUpdate,
  rollbackAvatarUpdate,
  storage,
} from "@/storage";
import speakeasy from "speakeasy";
import qrcode from "qrcode";
import crypto from "crypto";
import { sendEmail } from "@/utils/email";
import {
  EmailChangeSubject,
  generate2FAOtpTemplate,
  generateEmailChangeTemplate,
  TwoFAOtpSubject,
} from "@/templates/email-templates";
import {
  EMAIL_OTP_TTL_MS,
  verifyAndConsumeEmailOtp,
  verifyTotpWithReplayGuard,
} from "@/utils/mfa";
import {
  generateVerificationToken,
  VerificationTokenTypes,
} from "@/utils/verificationToken";

const CASE_INSENSITIVE_COLLATION = { locale: "en", strength: 2 } as const;

async function findUserByUsernameInsensitive(
  username: string,
  excludeUserId?: string,
) {
  const filter: Record<string, unknown> = { username: username.trim() };
  if (excludeUserId) {
    filter._id = { $ne: excludeUserId };
  }
  return await User.findOne(filter).collation(CASE_INSENSITIVE_COLLATION);
}

function isProfileComplete(user: {
  name?: string;
  username?: string;
  dob?: Date;
}): boolean {
  return !!(user.name && user.username && user.dob);
}

export async function updateProfile(
  userId: string,
  data: {
    name?: string;
    bio?: string;
    removeAvatar?: string;
    dob?: string;
    privacyOnlineStatus?: string;
    privacyLastSeen?: string;
    privacyReadReceipts?: boolean | string;
    privacyAllowUnknown?: boolean | string;
  },
  file?: Express.Multer.File,
): Promise<{ user: any; isProfileComplete: boolean }> {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  const {
    name,
    bio,
    removeAvatar,
    dob,
    privacyOnlineStatus,
    privacyLastSeen,
    privacyReadReceipts,
    privacyAllowUnknown,
  } = data;

  const avatarUpdate = await prepareAvatarUpdate(user.avatar, removeAvatar, file);

  try {
    if (name) user.name = name;
    if (avatarUpdate.hasChange) user.avatar = avatarUpdate.nextAvatar;
    if (bio !== undefined) user.bio = bio;
    if (dob) user.dob = new Date(dob);

    if (privacyOnlineStatus !== undefined) {
      user.privacyOnlineStatus = privacyOnlineStatus as any;
    }
    if (privacyLastSeen !== undefined) {
      user.privacyLastSeen = privacyLastSeen as any;
    }
    if (privacyReadReceipts !== undefined) {
      user.privacyReadReceipts =
        privacyReadReceipts === true || privacyReadReceipts === "true";
    }
    if (privacyAllowUnknown !== undefined) {
      user.privacyAllowUnknown =
        privacyAllowUnknown === true || privacyAllowUnknown === "true";
    }

    await user.save();
  } catch (err) {
    await rollbackAvatarUpdate(avatarUpdate);
    throw err;
  }

  await commitAvatarUpdate(avatarUpdate);

  return { user, isProfileComplete: isProfileComplete(user) };
}

export async function completeProfile(
  userId: string,
  data: {
    name: string;
    username: string;
    dob: string;
    bio?: string;
    removeAvatar?: string;
  },
  file?: Express.Multer.File,
): Promise<{ user: any; isProfileComplete: boolean }> {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  if (isProfileComplete(user)) {
    throw new BadRequestError("Profile is already completed", "BAD_REQUEST");
  }

  const { name, username, dob, bio, removeAvatar } = data;
  const normalizedUsername = username.trim();

  if (normalizedUsername.toLowerCase() !== (user.username ?? "").toLowerCase()) {
    const existing = await findUserByUsernameInsensitive(
      normalizedUsername,
      user._id.toString(),
    );
    if (existing) {
      throw new ConflictError("Username is already taken", "USERNAME_TAKEN");
    }
  }

  const avatarUpdate = await prepareAvatarUpdate(user.avatar, removeAvatar, file);

  try {
    user.name = name.trim();
    user.username = normalizedUsername;
    user.dob = new Date(dob);
    if (bio !== undefined) user.bio = bio;
    if (avatarUpdate.hasChange) user.avatar = avatarUpdate.nextAvatar;

    await user.save();
  } catch (err) {
    await rollbackAvatarUpdate(avatarUpdate);
    throw err;
  }

  await commitAvatarUpdate(avatarUpdate);

  return { user, isProfileComplete: true };
}

export async function getMe(
  userId: string,
): Promise<{ user: any; isProfileComplete: boolean }> {
  const user = await User.findById(userId);

  if (!user) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  return { user, isProfileComplete: isProfileComplete(user) };
}

export async function checkUsername(
  username: string,
): Promise<{ available: boolean }> {
  const existing = await findUserByUsernameInsensitive(username);
  return { available: !existing };
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getUsers(
  query: { search: string; cursor?: string; limit?: string | number },
  currentUserId: string,
): Promise<{
  users: any[];
  pagination: { nextCursor: any; hasNextPage: boolean; limit: number };
}> {
  const { search, cursor, limit = 10 } = query;
  const limitNumber = Number(limit) || 10;

  const { Conversation } = await import("@/models/conversation.model");
  const conversations = await Conversation.find(
    { participants: currentUserId },
    { participants: 1 },
  );
  const knownUserIds = new Set<string>();
  conversations.forEach((c) => {
    c.participants.forEach((p) => {
      knownUserIds.add(p.toString());
    });
  });

  const mongoose = await import("mongoose");
  const knownUserObjectIds = Array.from(knownUserIds).map(
    (id) => new mongoose.Types.ObjectId(id),
  );

  const currentUser = await User.findById(currentUserId, { blockedUsers: 1 });
  const usersWhoBlockedMe = await User.find(
    { blockedUsers: currentUserId },
    { _id: 1 },
  );
  const excludeUserIds = [
    new mongoose.Types.ObjectId(currentUserId),
    ...(currentUser?.blockedUsers || []),
    ...usersWhoBlockedMe.map((u) => u._id),
  ];

  const normalizedSearch = search.trim();
  const isHandleSearch = normalizedSearch.startsWith("@");
  const rawTerm = isHandleSearch
    ? normalizedSearch.slice(1).trim()
    : normalizedSearch;
  if (!rawTerm) {
    throw new BadRequestError(
      "Search query must be at least 2 characters",
      "VALIDATION_ERROR",
    );
  }
  const escapedTerm = escapeRegex(rawTerm);

  const searchCriteria = isHandleSearch
    ? { username: { $regex: escapedTerm, $options: "i" } }
    : {
        $or: [
          { username: { $regex: escapedTerm, $options: "i" } },
          { name: { $regex: escapedTerm, $options: "i" } },
        ],
      };

  const privacyCriteria = {
    $or: [
      { privacyAllowUnknown: { $ne: false } },
      { _id: { $in: knownUserObjectIds } },
    ],
  };

  const dbQuery: any = {
    _id: { $nin: excludeUserIds },
    $and: [searchCriteria, privacyCriteria],
  };

  if (cursor) {
    dbQuery._id = { ...dbQuery._id, $gt: new mongoose.Types.ObjectId(cursor) };
  }

  const users = await User.find(dbQuery)
    .sort({ _id: 1 })
    .limit(limitNumber + 1);

  const hasNextPage = users.length > limitNumber;

  if (hasNextPage) {
    users.pop();
  }

  const nextCursor = hasNextPage ? users[users.length - 1]._id : null;

  return {
    users,
    pagination: {
      nextCursor,
      hasNextPage,
      limit: limitNumber,
    },
  };
}

export async function blockUser(
  currentUserId: string,
  targetUserId: string,
): Promise<void> {
  if (currentUserId === targetUserId) {
    throw new BadRequestError("You cannot block yourself", "BAD_REQUEST");
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  await User.findByIdAndUpdate(currentUserId, {
    $addToSet: { blockedUsers: targetUser._id },
  });
}

export async function unblockUser(
  currentUserId: string,
  targetUserId: string,
): Promise<void> {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  await User.findByIdAndUpdate(currentUserId, {
    $pull: { blockedUsers: targetUser._id },
  });
}

export async function reportUser(
  reporterId: string,
  targetUserId: string,
  reason?: string,
): Promise<void> {
  if (reporterId === targetUserId) {
    throw new BadRequestError("You cannot report yourself", "BAD_REQUEST");
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  await Report.create({
    reporterId,
    reportedUserId: targetUser._id,
    reason: reason || "Reported by user",
  });
}

export async function getBlockedUsers(
  userId: string,
): Promise<{ blockedUsers: any[] }> {
  const populatedUser = await User.findById(userId).populate(
    "blockedUsers",
    "name email avatar username",
  );

  return {
    blockedUsers: (populatedUser?.blockedUsers || []).filter(Boolean),
  };
}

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

  for (const sessionId of revokedSessionIds) {
    emitToUser(user._id.toHexString(), "session:revoked", { sessionId });
  }
}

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

  user.username = normalizedUsername;
  await user.save();

  return { user };
}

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

  const existingUser = await User.findOne({ email: targetEmail });
  if (existingUser) {
    throw new ConflictError(
      "Email is already registered",
      "EMAIL_ALREADY_EXISTS",
    );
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

  return {
    message:
      "Verification link sent to your new email. Please verify it to complete the change.",
  };
}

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

  if (user) {
    await User.deleteOne({ _id: userId });
  }
}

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
}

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
}

export async function get2FAStatus(
  userId: string,
): Promise<{ enabled: boolean; totpEnabled: boolean; emailEnabled: boolean }> {
  const user = await User.findById(userId);
  if (!user) throw new NotFoundError("User not found", "USER_NOT_FOUND");

  return {
    enabled: user.twoFactorEnabled,
    totpEnabled: user.twoFactorTotpEnabled,
    emailEnabled: user.twoFactorEmailEnabled,
  };
}
