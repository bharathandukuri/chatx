import { Socket } from "socket.io";
import { verifyAccessToken } from "@/utils/jwt";
import { User } from "@/models/user.model";
import { isExpired } from "@/utils/date-time";

export async function socketAuthMiddleware(
    socket: Socket,
    next: (err?: Error) => void
) {
    try {
        const token = socket.handshake.auth?.token as string | undefined;

        if (!token) {
            return next(new Error("Authentication token missing"));
        }

        const decoded = verifyAccessToken(token);
        const { sub, sid } = decoded;

        if (!sub || !sid) {
            return next(new Error("Invalid token payload"));
        }

        const user = await User.findById(sub);
        if (!user) {
            return next(new Error("User not found"));
        }

        const session = user.sessions.id(sid);
        if (!session || session.isRevoked || isExpired(session.expiresAt)) {
            return next(new Error("Session expired or revoked"));
        }

        socket.data.userId = sub;
        socket.data.sessionId = sid;

        next();
    } catch {
        next(new Error("Invalid or expired token"));
    }
}