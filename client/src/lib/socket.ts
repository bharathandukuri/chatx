import { io, Socket } from "socket.io-client";
import {
  getAccessToken,
  isAccessTokenExpired,
  refreshAccessToken,
} from "@/lib/auth-token";

const RAW_BACKEND_URL = (import.meta.env.VITE_BACKEND_URL ?? "").trim();

function resolveSocketOrigin(rawUrl: string): string | undefined {
  if (!rawUrl || rawUrl.startsWith("/")) {
    return undefined;
  }
  try {
    return new URL(rawUrl).origin;
  } catch {
    return undefined;
  }
}

// Single socket instance connected manually by SocketProvider.
// The `auth` callback always reads the latest in-memory access token and shares
// the single-flight refresh mutex on expiry.
export const socket: Socket = io(resolveSocketOrigin(RAW_BACKEND_URL), {
  autoConnect: false,
  withCredentials: true,
  auth: (cb) => {
    const token = getAccessToken();
    if (token && !isAccessTokenExpired(token, 10)) {
      cb({ token });
      return;
    }

    refreshAccessToken()
      .then((freshToken) => {
        cb({ token: freshToken });
      })
      .catch(() => {
        cb({ token: token ?? "" });
      });
  },
});
