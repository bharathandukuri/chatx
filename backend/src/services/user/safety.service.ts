import { Report } from "@/models/report.model";
import { User } from "@/models/user.model";
import {
  CACHE_TTL,
  EPOCH_KEYS,
  cacheKeys,
  getEpoch,
  getOrSetCache,
  invalidateUserBlocksCache,
} from "@/services/cache.service";
import { BadRequestError, NotFoundError } from "@/utils/app-error";
import { getSharedConversationUserIds } from "@/utils/shared-conversation";

/** Escapes regular-expression metacharacters in a user-provided search string. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Searches discoverable users by username or name while respecting blocks and unknown-user privacy settings. */
export async function getUsers(
  query: { search: string; cursor?: string; limit?: string | number },
  currentUserId: string,
): Promise<{
  users: any[];
  pagination: { nextCursor: any; hasNextPage: boolean; limit: number };
}> {
  const { search, cursor, limit = 10 } = query;
  const limitNumber = Number(limit) || 10;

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

  const epoch = await getEpoch(EPOCH_KEYS.USERS_SEARCH);
  const { value } = await getOrSetCache(
    cacheKeys.userSearch(currentUserId, epoch, normalizedSearch, cursor, limitNumber),
    CACHE_TTL.USER_SEARCH_SECONDS,
    async () => {
      const knownUserIds = await getSharedConversationUserIds(currentUserId);

      const mongoose = await import("mongoose");
      const knownUserObjectIds = knownUserIds.map(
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
    },
  );
  return value;
}

/** Adds another user to the current user's blockedUsers list. */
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
  await invalidateUserBlocksCache(currentUserId);
}

/** Removes another user from the current user's blockedUsers list. */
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
  await invalidateUserBlocksCache(currentUserId);
}

/** Creates an abuse/safety report targeting another user. */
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

/** Returns populated public profiles for all non-deleted users currently blocked by the user. */
export async function getBlockedUsers(
  userId: string,
): Promise<{ blockedUsers: any[] }> {
  const { value } = await getOrSetCache(
    cacheKeys.userBlocks(userId),
    CACHE_TTL.USER_BLOCKS_SECONDS,
    async () => {
      const populatedUser = await User.findById(userId).populate(
        "blockedUsers",
        "name email avatar username",
      );

      return {
        blockedUsers: (populatedUser?.blockedUsers || []).filter(Boolean),
      };
    },
  );
  return value;
}
