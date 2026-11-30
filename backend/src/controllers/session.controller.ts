import { HTTP_STATUS } from "@/config/http.config";
import { asyncHandler } from "@/middlewares/asyncHandler";
import { emitToUser } from "@/socket";
import { successResponse } from "@/utils/api-response";
import { BadRequestError, NotFoundError } from "@/utils/app-error";

export const getSessionsHandler = asyncHandler(async (req, res) => {
  const user = req.user!;

  const sessions = [...user.sessions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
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
