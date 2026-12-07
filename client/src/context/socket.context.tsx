import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import { socket } from "@/lib/socket";
import useAuth from "@/context/auth.context";
import { logoutFn } from "@/api/methods/auth";

type SocketContextType = {
  socket: typeof socket;
  socketConnected: boolean;
  hasEverConnected: boolean;
  hasConnectError: boolean;
};

const SocketContext = createContext<SocketContextType | undefined>(undefined);

type SocketProviderProps = {
  children: ReactNode;
};

export function SocketProvider({ children }: SocketProviderProps) {
  const { isAuthenticated, accessTokenPayload, clearAuth } = useAuth();
  const [socketConnected, setSocketConnected] = useState(false);
  const [hasEverConnected, setHasEverConnected] = useState(false);
  const [hasConnectError, setHasConnectError] = useState(false);
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);
  const sessionId = accessTokenPayload?.sid;

  useEffect(() => {
    if (!isAuthenticated || !sessionId) {
      return;
    }

    const onConnect = () => {
      setSocketConnected(true);
      setHasEverConnected(true);
      setHasConnectError(false);
    };

    const onDisconnect = () => {
      setSocketConnected(false);
    };

    const onConnectError = () => {
      setSocketConnected(false);
      setHasConnectError(true);
    };

    const onWindowOnline = () => {
      if (!socket.connected) {
        socket.connect();
      }
    };

    const onWindowOffline = () => {
      setSocketConnected(false);
    };

    const handleSessionRevoked = ({
      sessionId: revokedId,
    }: {
      sessionId: string;
    }) => {
      if (revokedId === sessionId) {
        socket.disconnect();
        clearAuth();
        logoutFn().catch(() => {});
        navigateRef.current("/auth/login", { replace: true });
      }
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("session:revoked", handleSessionRevoked);
    window.addEventListener("online", onWindowOnline);
    window.addEventListener("offline", onWindowOffline);

    socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("session:revoked", handleSessionRevoked);
      window.removeEventListener("online", onWindowOnline);
      window.removeEventListener("offline", onWindowOffline);
      socket.disconnect();
      setSocketConnected(false);
      setHasEverConnected(false);
      setHasConnectError(false);
    };
  }, [isAuthenticated, sessionId, clearAuth]);

  return (
    <SocketContext.Provider
      value={{ socket, socketConnected, hasEverConnected, hasConnectError }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within SocketProvider");
  return ctx;
}
