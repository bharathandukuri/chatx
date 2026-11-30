import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { socket } from "@/lib/socket";
import useAuth from "@/context/auth.context";
import { logoutFn } from "@/api/methods/auth";

type SocketContextType = {
  socket: typeof socket;
};

const SocketContext = createContext<SocketContextType | undefined>(undefined);

type SocketProviderProps = {
  children: ReactNode;
};

export function SocketProvider({ children }: SocketProviderProps) {
  const { isAuthenticated, accessTokenPayload, clearAuth } = useAuth();
  const navigate = useNavigate();
  const sessionId = accessTokenPayload?.sid;

  useEffect(() => {
    if (!isAuthenticated || !sessionId) return;

    socket.connect();

    const handleSessionRevoked = ({
      sessionId: revokedId,
    }: {
      sessionId: string;
    }) => {
      if (revokedId === sessionId) {
        socket.disconnect();
        clearAuth();
        logoutFn().catch(() => {});
        navigate("/auth/login", { replace: true });
      }
    };

    socket.on("session:revoked", handleSessionRevoked);

    return () => {
      socket.off("session:revoked", handleSessionRevoked);
      socket.disconnect();
    };
  }, [isAuthenticated, sessionId, clearAuth, navigate]);

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within SocketProvider");
  return ctx;
}
