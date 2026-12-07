import { RequestInfo } from "@/@types/global";
import { env } from "@/config/env.config";
import { SessionSubDocument, User, UserDocument } from "@/models/user.model";
import { invalidateUserSessionsCache } from "@/services/cache.service";
import { emitToUser } from "@/socket";
import { UnauthorizedError } from "@/utils/app-error";
import { isExpired, parseDate } from "@/utils/date-time";
import { compareHashedToken, compareValue, hashToken } from "@/utils/hash";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "@/utils/jwt";

const MAX_ACTIVE_SESSIONS = 5;
const REFRESH_GRACE_WINDOW_MS = 30 * 1000;

/**
 * Prunes expired/revoked sessions, enforces the per-user active session cap by evicting the oldest,
 * and issues a fresh session with hashed refresh token and JWT pair.
 */
export async function issueSessionAndTokens(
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
    lastActive: new Date(),
    expiresAt,
  });

  const session: SessionSubDocument = user.sessions[sessionCount - 1];
  const sessionId = session._id.toHexString();

  const accessToken = generateAccessToken(userId, sessionId);
  const refreshToken = generateRefreshToken(userId, sessionId);

  session.token = hashToken(refreshToken);

  await user.save();
  await invalidateUserSessionsCache(userId);

  return { accessToken, refreshToken, user, expiresAt };
}

/** Revokes the session identified by the supplied refresh token, ignoring invalid/expired tokens. */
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
    await invalidateUserSessionsCache(sub);
  } catch {
    // Ignore token verification errors during logout
  }
}

/** Revokes every active session belonging to the user and emits socket notifications. */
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
    await invalidateUserSessionsCache(user._id.toHexString());
    for (const sessionId of revokedSessionIds) {
      emitToUser(user._id.toHexString(), "session:revoked", { sessionId });
    }
  }
}

/**
 * Validates and rotates a refresh token, honoring legacy bcrypt tokens and the multi-tab
 * 30s grace window while revoking compromised sessions on outside-window reuse.
 */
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
        "sessions.$.lastActive": new Date(),
      },
    },
    { returnDocument: "after" },
  );

  if (rotatedUser) {
    const newAccessToken = generateAccessToken(sub, sid);
    await invalidateUserSessionsCache(sub);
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
            "sessions.$.lastActive": new Date(),
          },
        },
        { returnDocument: "after" },
      );

      if (migrated) {
        await invalidateUserSessionsCache(sub);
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
  await invalidateUserSessionsCache(sub);
  emitToUser(sub, "session:revoked", { sessionId: sid });

  throw new UnauthorizedError(
    "Security breach detected. Please login again.",
    "SECURITY_BREACH",
  );
}
