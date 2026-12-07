import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  CheckCircle2,
  Clock,
  Globe,
  LogOut,
  Monitor,
  ShieldOff,
  Smartphone,
  Tablet,
} from "lucide-react";
import {
  useGetSessions,
  useRevokeOtherSessions,
  useRevokeSession,
} from "@/api/hooks/session";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import useAuth from "@/context/auth.context";
import { showApiError } from "@/lib/api-error";
import {
  formatRelativeSessionTime,
  parseSessionDevice,
  type ParsedDeviceType,
} from "@/lib/session-utils";
import { cn } from "@/lib/utils";
import type { Session } from "@/types/user";

function renderDeviceIcon(deviceType: ParsedDeviceType) {
  if (deviceType === "mobile") {
    return <Smartphone className="h-5 w-5 text-muted-foreground" />;
  }
  if (deviceType === "tablet") {
    return <Tablet className="h-5 w-5 text-muted-foreground" />;
  }
  return <Monitor className="h-5 w-5 text-muted-foreground" />;
}

function SessionsSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading sessions">
      {Array.from({ length: 3 }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-start gap-3 rounded-xl border border-border/70 p-4"
        >
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-44 rounded-md" />
            <Skeleton className="h-3 w-32 rounded-md" />
          </div>
          <Skeleton className="h-8 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

type ConfirmSessionState =
  | { kind: "single"; session: Session; label: string; isCurrent: boolean }
  | { kind: "others"; count: number }
  | null;

function SessionsTab() {
  const { data, isLoading, isError, refetch } = useGetSessions();
  const revokeSession = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [confirmState, setConfirmState] = useState<ConfirmSessionState>(null);

  const sessions = data?.data?.sessions ?? [];
  const currentSessionId = data?.data?.currentSessionId;
  const activeSessions = sessions.filter((s) => !s.isRevoked);
  const otherActiveSessions = activeSessions.filter(
    (s) => s._id !== currentSessionId
  );

  const handleConfirmAction = async () => {
    if (!confirmState) return;

    if (confirmState.kind === "single") {
      const { session, isCurrent } = confirmState;
      try {
        await revokeSession.mutateAsync(session._id);
        setConfirmState(null);
        if (isCurrent) {
          await logout().finally(() => {
            navigate("/auth/login", { replace: true });
          });
        } else {
          toast.success("Session revoked");
        }
      } catch (err) {
        showApiError(err, "Failed to revoke session");
      }
      return;
    }

    try {
      const res = await revokeOthers.mutateAsync();
      setConfirmState(null);
      const count = res.data?.revokedCount ?? 0;
      toast.success(
        count > 0
          ? `Signed out ${count} other device${count === 1 ? "" : "s"}`
          : "No other active sessions remained"
      );
    } catch (err) {
      showApiError(err, "Failed to sign out other devices");
    }
  };

  if (isLoading) {
    return <SessionsSkeleton />;
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
        <ShieldOff className="h-8 w-8 text-muted-foreground" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            Failed to load sessions
          </p>
          <p className="text-xs text-muted-foreground">
            Please check your connection and try again.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!sessions.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-muted-foreground">
        <Monitor className="h-8 w-8 opacity-70" />
        <p>No active sessions found.</p>
      </div>
    );
  }

  const isMutating = revokeSession.isPending || revokeOthers.isPending;

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-muted-foreground">
            {activeSessions.length} active session
            {activeSessions.length === 1 ? "" : "s"}
          </p>

          {otherActiveSessions.length > 0 && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isMutating}
              onClick={() =>
                setConfirmState({
                  kind: "others",
                  count: otherActiveSessions.length,
                })
              }
              className="gap-1.5"
            >
              <LogOut className="size-3.5" />
              Sign out all other devices
            </Button>
          )}
        </div>

        <div className="space-y-3">
          {sessions.map((session) => {
            const isCurrent = session._id === currentSessionId;
            const isRevoked = session.isRevoked;
            const parsed = parseSessionDevice(session.userAgent, {
              browser: session.browser,
              os: session.os,
              device: session.device,
            });
            const activityTimestamp = session.lastActive ?? session.createdAt;
            const isPending =
              revokeSession.isPending && revokeSession.variables === session._id;

            return (
              <div
                key={session._id}
                className={cn(
                  "flex flex-col gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-start sm:justify-between",
                  isCurrent
                    ? "border-row-selected-border/45 bg-row-selected/45"
                    : "border-border/80 bg-card",
                  isRevoked && "opacity-60"
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                    {renderDeviceIcon(parsed.deviceType)}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {parsed.label}
                      </span>
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-row-selected-border/35 bg-row-selected px-2 py-0.5 text-[11px] font-semibold text-primary-text">
                          <CheckCircle2 className="h-3 w-3" />
                          This device
                        </span>
                      )}
                      {isRevoked && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-destructive-soft px-2 py-0.5 text-[11px] font-semibold text-destructive-soft-foreground">
                          <ShieldOff className="h-3 w-3" />
                          Revoked
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {session.ip && (
                        <span className="flex items-center gap-1 break-all">
                          <Globe className="h-3 w-3 shrink-0" />
                          <span>IP: {session.ip}</span>
                        </span>
                      )}
                      <span
                        className="flex items-center gap-1"
                        title={
                          activityTimestamp
                            ? new Date(activityTimestamp).toLocaleString()
                            : undefined
                        }
                      >
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>
                          Last active{" "}
                          {formatRelativeSessionTime(activityTimestamp)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                {!isRevoked && (
                  <div className="flex shrink-0 justify-end sm:self-center">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={isMutating}
                      onClick={() =>
                        setConfirmState({
                          kind: "single",
                          session,
                          label: parsed.label,
                          isCurrent,
                        })
                      }
                    >
                      {isPending && <Spinner className="mr-1.5 size-3.5" />}
                      {isCurrent ? "Sign out" : "Revoke"}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          Browser, OS, IP address, and activity timestamps come directly from
          your sign-in and session-refresh records.
        </p>
      </div>

      <AlertDialog
        open={Boolean(confirmState)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isMutating) setConfirmState(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmState?.kind === "others"
                ? "Sign out all other devices?"
                : confirmState?.isCurrent
                  ? "Sign out this device?"
                  : "Revoke this session?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmState?.kind === "others"
                ? `This will immediately sign out ${confirmState.count} other active session${confirmState.count === 1 ? "" : "s"}. You will stay signed in here.`
                : confirmState?.isCurrent
                  ? "You will be logged out of ChatX on this browser and returned to the sign-in screen."
                  : `${confirmState?.label ?? "This device"} will be signed out immediately and will need to sign in again.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isMutating}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive-solid"
              disabled={isMutating}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmAction();
              }}
            >
              {isMutating && <Spinner className="mr-2 size-4" />}
              {confirmState?.kind === "others"
                ? "Sign out others"
                : confirmState?.isCurrent
                  ? "Sign out"
                  : "Revoke"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default SessionsTab;
