import { asyncHandler } from "./asyncHandler";
import { UnauthorizedError } from "@/utils/app-error";
import { verifyAccessToken } from "@/utils/jwt";
import { User } from "@/models/user.model";
import { isExpired } from "@/utils/date-time";

export const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError(
      "Access token missing or invalid",
      "INVALID_SESSION",
    );
  }

  const accessToken = authHeader.split(" ")[1];

  if (!accessToken) {
    throw new UnauthorizedError("Access token missing", "INVALID_SESSION");
  }

  let decoded;
  try {
    decoded = verifyAccessToken(accessToken);
  } catch (error: any) {
    throw new UnauthorizedError(
      error.name === "TokenExpiredError"
        ? "Access token expired"
        : "Invalid access token",
      "INVALID_SESSION",
    );
  }
  const { sub, sid } = decoded;

  if (!sub || !sid) {
    throw new UnauthorizedError("Invalid access token", "INVALID_SESSION");
  }

  const user = await User.findById(sub);

  if (!user) {
    throw new UnauthorizedError("User not found", "INVALID_SESSION");
  }

  const session = user.sessions.id(sid);

  if (!session || session.isRevoked || isExpired(session.expiresAt)) {
    throw new UnauthorizedError(
      "Session expired or revoked",
      "SESSION_EXPIRED",
    );
  }

  req.user = user;
  req.sessionId = session._id;

  next();
});
