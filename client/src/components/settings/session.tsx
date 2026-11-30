import { useGetSessions, useRevokeSession } from "@/api/hooks/session";
import useAuth from "@/context/auth.context";
import { logoutFn } from "@/api/methods/auth";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  MapPin,
  Clock,
  ShieldOff,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
function timeAgo(date: Date | string): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

function DeviceIcon({ device }: { device?: string }) {
  const d = device?.toLowerCase() ?? "";
  if (d.includes("mobile") || d.includes("phone"))
    return <Smartphone className="h-5 w-5 text-muted-foreground" />;
  if (d.includes("tablet"))
    return <Tablet className="h-5 w-5 text-muted-foreground" />;
  return <Monitor className="h-5 w-5 text-muted-foreground" />;
}

function SessionsTab() {
  const { data, isLoading, isError } = useGetSessions();
  const revokeSession = useRevokeSession();
  const { clearAuth } = useAuth();
  const navigate = useNavigate();

  const sessions = data?.data?.sessions ?? [];
  const currentSessionId = data?.data?.currentSessionId;

  const handleRevoke = (sessionId: string) => {
    const isCurrentSession = sessionId === currentSessionId;

    revokeSession.mutate(sessionId, {
      onSuccess: () => {
        if (isCurrentSession) {
          logoutFn()
            .catch(() => {})
            .finally(() => {
              clearAuth();
              navigate("/auth/login", { replace: true });
            });
        } else {
          toast.success("Session revoked");
        }
      },
      onError: () => {
        toast.error("Failed to revoke session");
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
        <ShieldOff className="h-8 w-8" />
        <p>Failed to load sessions. Please try again.</p>
      </div>
    );
  }

  if (!sessions.length) {
    return (
      <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
        <Monitor className="h-8 w-8" />
        <p>No active sessions found.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        These devices are currently logged in to your account. Revoke any
        session you don&apos;t recognise.
      </p>

      {sessions.map((session) => {
        const isCurrent = session._id === currentSessionId;
        const isRevoked = session.isRevoked;
        const isPending =
          revokeSession.isPending && revokeSession.variables === session._id;

        return (
          <div
            key={session._id}
            className={cn(
              "flex items-start gap-4 rounded-xl border p-4 transition-colors",
              isCurrent && "border-primary/40 bg-primary/5",
              isRevoked && "opacity-50"
            )}
          >
            <div className="mt-0.5 shrink-0">
              <DeviceIcon device={session.device} />
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium">
                  {session.browser ?? "Unknown browser"}
                  {session.os ? ` on ${session.os}` : ""}
                </span>
                {isCurrent && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    <CheckCircle2 className="h-3 w-3" />
                    This device
                  </span>
                )}
                {isRevoked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                    <ShieldOff className="h-3 w-3" />
                    Revoked
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {session.ip && (
                  <span className="flex items-center gap-1">
                    <Globe className="h-3 w-3" />
                    {session.ip}
                  </span>
                )}
                {(session.location?.city || session.location?.country) && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {[session.location.city, session.location.country]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {timeAgo(session.createdAt)}
                </span>
              </div>
            </div>

            {!isRevoked && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={isPending}
                onClick={() => handleRevoke(session._id)}
                title={isCurrent ? "Log out this session" : "Revoke session"}
              >
                {isPending ? (
                  <Spinner className="h-4 w-4" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default SessionsTab;
