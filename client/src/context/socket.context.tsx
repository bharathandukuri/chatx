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
  const { accessToken, accessTokenPayload, clearAuth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!accessToken) return;

    socket.auth = { token: accessToken };
    socket.connect();

    const handleSessionRevoked = ({ sessionId }: { sessionId: string }) => {
      if (sessionId === accessTokenPayload?.sid) {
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
  }, [accessToken, accessTokenPayload?.sid, clearAuth, navigate]);

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within SocketProvider");
  return ctx;
}
