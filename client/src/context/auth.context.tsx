import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { logoutAllFn, logoutFn } from "@/api/methods/auth";
import {
  clearAccessToken,
  decodeAccessToken,
  getAccessToken,
  isAccessTokenExpired,
  onSessionLost,
  refreshAccessToken,
  setAccessToken,
  subscribeAccessToken,
} from "@/lib/auth-token";
import { socket } from "@/lib/socket";
import { useChatStore } from "@/store/chat";
import { usePresenceStore } from "@/store/presence";

export type AccessTokenPayload = {
  sub: string;
  sid: string;
  exp: number;
  iat: number;
};

type AuthContextType = {
  accessToken: string | null;
  accessTokenPayload: AccessTokenPayload | null;
  setAuth: (token: string) => void;
  clearAuth: () => void;
  isAuthenticated: boolean;
  authLoading: boolean;
  refreshAuth: () => Promise<boolean>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type AuthProviderProps = {
  children: ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const [accessToken, setAccessTokenState] = useState<string | null>(() => {
    const initial = getAccessToken();
    return initial && !isAccessTokenExpired(initial) ? initial : null;
  });
  const [authLoading, setAuthLoading] = useState(true);

  const accessTokenPayload: AccessTokenPayload | null = useMemo(
    () => decodeAccessToken(accessToken) as AccessTokenPayload | null,
    [accessToken]
  );

  const isAuthenticated = Boolean(accessToken && accessTokenPayload);

  const resetSessionStores = useCallback(() => {
    socket.disconnect();
    useChatStore.getState().reset();
    usePresenceStore.getState().reset();
    queryClient.clear();
  }, [queryClient]);

  const setAuth = useCallback((token: string) => {
    const decoded = decodeAccessToken(token);
    if (!decoded || decoded.exp * 1000 <= Date.now()) {
      clearAccessToken();
      setAccessTokenState(null);
      setAuthLoading(false);
      return;
    }

    setAccessToken(token);
    setAccessTokenState(token);
    setAuthLoading(false);
  }, []);

  const clearAuth = useCallback(() => {
    clearAccessToken();
    setAccessTokenState(null);
    resetSessionStores();
    setAuthLoading(false);
  }, [resetSessionStores]);

  const refreshAuth = useCallback(async (): Promise<boolean> => {
    try {
      const freshToken = await refreshAccessToken();
      const decoded = decodeAccessToken(freshToken);
      if (!decoded || decoded.exp * 1000 <= Date.now()) {
        clearAuth();
        return false;
      }
      setAccessTokenState(freshToken);
      return true;
    } catch {
      clearAccessToken();
      setAccessTokenState(null);
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, [clearAuth]);

  useEffect(() => {
    const unsubscribeToken = subscribeAccessToken((nextToken) => {
      if (nextToken && !isAccessTokenExpired(nextToken)) {
        setAccessTokenState(nextToken);
      } else {
        setAccessTokenState(null);
      }
    });
    const unsubscribeLost = onSessionLost(() => {
      setAccessTokenState(null);
      resetSessionStores();
      setAuthLoading(false);
    });

    return () => {
      unsubscribeToken();
      unsubscribeLost();
    };
  }, [resetSessionStores]);

  useEffect(() => {
    let active = true;

    const initAuth = async () => {
      const current = getAccessToken();
      if (current && !isAccessTokenExpired(current)) {
        if (active) {
          setAccessTokenState(current);
          setAuthLoading(false);
        }
        return;
      }

      try {
        const freshToken = await refreshAccessToken();
        if (active) {
          setAccessTokenState(freshToken);
        }
      } catch {
        clearAccessToken();
        if (active) {
          setAccessTokenState(null);
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    };

    void initAuth();

    return () => {
      active = false;
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutFn();
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  const logoutAll = useCallback(async () => {
    try {
      await logoutAllFn();
    } catch (error) {
      console.error("Logout all failed:", error);
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  const value = useMemo<AuthContextType>(
    () => ({
      accessToken,
      accessTokenPayload,
      setAuth,
      clearAuth,
      isAuthenticated,
      authLoading,
      refreshAuth,
      logout,
      logoutAll,
    }),
    [
      accessToken,
      accessTokenPayload,
      setAuth,
      clearAuth,
      isAuthenticated,
      authLoading,
      refreshAuth,
      logout,
      logoutAll,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export default function useAuth() {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return ctx;
}
