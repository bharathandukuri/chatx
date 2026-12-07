import { HTTP_STATUS } from "@/config/http.config";
import { asyncHandler } from "@/middlewares/asyncHandler";
import { User } from "@/models/user.model";
import {
  CACHE_TTL,
  cacheKeys,
  getOrSetCache,
  invalidateUserSessionsCache,
} from "@/services/cache.service";
import { emitToUser } from "@/socket";
import { successResponse } from "@/utils/api-response";
import { BadRequestError, NotFoundError } from "@/utils/app-error";

export const getSessionsHandler = asyncHandler(async (req, res) => {
  const user = req.user!;
  const userId = user._id.toString();

  const { value: sessions } = await getOrSetCache(
    cacheKeys.userSessions(userId),
    CACHE_TTL.USER_SESSIONS_SECONDS,
    async () => {
      const freshUser = await User.findById(userId).select("sessions");
      const list = [...(freshUser?.sessions ?? user.sessions)];
      list.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      return JSON.parse(JSON.stringify(list));
    },
  );

  return successResponse(
    res,
    HTTP_STATUS.OK,
    "Sessions retrieved successfully",
    { sessions, currentSessionId: req.sessionId?.toHexString() },
  );
});

export const revokeSessionHandler = asyncHandler(async (req, res) => {
  const user = req.user!;
  const { sessionId } = (req.validated?.params ?? req.params) as { sessionId: string };

  const session = user.sessions.id(sessionId);

  if (!session) {
    throw new NotFoundError("Session not found", "SESSION_NOT_FOUND");
  }

  if (session.isRevoked) {
    throw new BadRequestError(
      "Session is already revoked",
      "SESSION_ALREADY_REVOKED",
    );
  }

  session.isRevoked = true;
  session.revokedAt = new Date();
  await user.save();
  await invalidateUserSessionsCache(user._id.toHexString());

  emitToUser(user._id.toHexString(), "session:revoked", { sessionId });

  return successResponse(res, HTTP_STATUS.OK, "Session revoked successfully");
});

export const revokeOtherSessionsHandler = asyncHandler(async (req, res) => {
  const user = req.user!;
  const currentSessionId = req.sessionId?.toHexString();
  const now = new Date();
  const revokedIds: string[] = [];

  for (const session of user.sessions) {
    const sid = session._id.toHexString();
    if (!session.isRevoked && (!currentSessionId || sid !== currentSessionId)) {
      session.isRevoked = true;
      session.revokedAt = now;
      revokedIds.push(sid);
    }
  }

  if (revokedIds.length > 0) {
    await user.save();
    await invalidateUserSessionsCache(user._id.toHexString());
    for (const sessionId of revokedIds) {
      emitToUser(user._id.toHexString(), "session:revoked", { sessionId });
    }
  }

  return successResponse(
    res,
    HTTP_STATUS.OK,
    "Other sessions revoked successfully",
    { revokedCount: revokedIds.length },
  );
});
