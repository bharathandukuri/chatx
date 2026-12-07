import { User } from "@/models/user.model";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/utils/app-error";
import {
  normalizeStoredDobToYmd,
  parseYmdToUtcDate,
  validateDobString,
} from "@/utils/dob";
import {
  commitAvatarUpdate,
  prepareAvatarUpdate,
  rollbackAvatarUpdate,
} from "@/storage";
import {
  CACHE_TTL,
  cacheKeys,
  getOrSetCache,
  invalidateUserProfileCache,
} from "@/services/cache.service";
import { findUserByUsernameInsensitive } from "./shared";

function isProfileComplete(user: {
  name?: string;
  username?: string;
  dob?: Date;
}): boolean {
  return !!(user.name && user.username && user.dob);
}

/** Updates a user's mutable profile fields, privacy preferences, and optional avatar upload. */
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
    if (dob !== undefined) {
      const trimmedDob = dob.trim();
      const existingNormalized = normalizeStoredDobToYmd(user.dob);
      const incomingNormalized = normalizeStoredDobToYmd(trimmedDob);
      const isUnchangedExisting =
        Boolean(existingNormalized) &&
        (trimmedDob === existingNormalized ||
          incomingNormalized === existingNormalized);

      if (!isUnchangedExisting) {
        const dobError = validateDobString(trimmedDob);
        if (dobError) {
          throw new BadRequestError(dobError, "VALIDATION_ERROR");
        }
        user.dob = parseYmdToUtcDate(trimmedDob);
      }
    }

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
  await invalidateUserProfileCache(userId);

  return { user, isProfileComplete: isProfileComplete(user) };
}

/** Completes initial onboarding details (name, username, dob, optional bio/avatar) for a new user. */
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
    user.dob = parseYmdToUtcDate(dob);
    if (bio !== undefined) user.bio = bio;
    if (avatarUpdate.hasChange) user.avatar = avatarUpdate.nextAvatar;

    await user.save();
  } catch (err) {
    await rollbackAvatarUpdate(avatarUpdate);
    throw err;
  }

  await commitAvatarUpdate(avatarUpdate);
  await invalidateUserProfileCache(userId, [normalizedUsername]);

  return { user, isProfileComplete: true };
}

/** Fetches the authenticated user document along with its profile completion status. */
export async function getMe(
  userId: string,
): Promise<{ user: any; isProfileComplete: boolean }> {
  const { value } = await getOrSetCache(
    cacheKeys.userMe(userId),
    CACHE_TTL.USER_ME_SECONDS,
    async () => {
      const user = await User.findById(userId);
      if (!user) {
        throw new NotFoundError("User not found", "USER_NOT_FOUND");
      }
      return { user, isProfileComplete: isProfileComplete(user) };
    },
  );
  return value;
}

/** Checks case-insensitively whether a username handle is available. */
export async function checkUsername(
  username: string,
): Promise<{ available: boolean }> {
  const { value } = await getOrSetCache(
    cacheKeys.usernameAvail(username),
    CACHE_TTL.USERNAME_AVAIL_SECONDS,
    async () => {
      const existing = await findUserByUsernameInsensitive(username);
      return { available: !existing };
    },
  );
  return value;
}
