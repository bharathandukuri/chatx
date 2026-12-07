import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import useAuth from "@/context/auth.context";
import { useSocket } from "@/context/socket.context";
import { resolveConnectionBannerState } from "@/lib/connection-status";

export function ConnectionBanner() {
  const { isAuthenticated } = useAuth();
  const { socketConnected, hasEverConnected, hasConnectError } = useSocket();
  const [isNavigatorOnline, setIsNavigatorOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsNavigatorOnline(true);
    const onOffline = () => setIsNavigatorOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const bannerState = resolveConnectionBannerState({
    isAuthenticated,
    isNavigatorOnline,
    socketConnected,
    hasEverConnected,
    hasConnectError,
  });

  if (!bannerState.visible) {
    return null;
  }

  return (
    <div
      data-slot="connection-banner"
      role="status"
      aria-live="polite"
      className="flex shrink-0 items-center justify-center gap-2 border-b border-warning-border bg-warning-soft px-4 py-2 text-xs font-medium text-warning-foreground"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
      <span>{bannerState.message}</span>
    </div>
  );
}
