import { io, Socket } from "socket.io-client";
import { getSocketOrigin } from "@/lib/api-base";
import {
  getAccessToken,
  isAccessTokenExpired,
  refreshAccessToken,
} from "@/lib/auth-token";

// Single socket instance connected manually by SocketProvider.
// The `auth` callback always reads the latest in-memory access token and shares
// the single-flight refresh mutex on expiry.
export const socket: Socket = io(getSocketOrigin(), {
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
