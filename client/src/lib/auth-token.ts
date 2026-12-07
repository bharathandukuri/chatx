import { decodeJWT, type JwtPayload } from "@/utils/jwt";

let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<string> | null = null;
let refreshHandler: (() => Promise<string>) | null = null;

const tokenListeners = new Set<(token: string | null) => void>();
const sessionLostListeners = new Set<() => void>();

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
  for (const listener of tokenListeners) {
    listener(token);
  }
}

export function clearAccessToken(): void {
  setAccessToken(null);
}

export function subscribeAccessToken(
  listener: (token: string | null) => void
): () => void {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
}

export function onSessionLost(listener: () => void): () => void {
  sessionLostListeners.add(listener);
  return () => {
    sessionLostListeners.delete(listener);
  };
}

export function notifySessionLost(): void {
  clearAccessToken();
  for (const listener of sessionLostListeners) {
    listener();
  }
}

export function registerRefreshHandler(fn: () => Promise<string>): void {
  refreshHandler = fn;
}

/**
 * Shared single-flight refresh mutex used by AuthProvider initialization,
 * Axios 401 retries, and Socket.IO reconnection auth callbacks.
 */
export async function refreshAccessToken(): Promise<string> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  if (!refreshHandler) {
    throw new Error("Auth refresh handler is not registered");
  }

  refreshInFlight = refreshHandler()
    .then((token) => {
      setAccessToken(token);
      return token;
    })
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

export function decodeAccessToken(token: string | null): JwtPayload | null {
  if (!token) return null;
  try {
    return decodeJWT(token);
  } catch {
    return null;
  }
}

export function isAccessTokenExpired(
  token: string | null,
  skewSeconds = 0
): boolean {
  const decoded = decodeAccessToken(token);
  if (!decoded?.exp) return true;
  return decoded.exp * 1000 <= Date.now() + skewSeconds * 1000;
}
