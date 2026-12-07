import { use2FAStatus } from "@/api/hooks/user";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Smartphone, Mail, Check, ChevronRight, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface TwoFASectionProps {
  onOpenSetup: (method: "totp" | "email") => void;
  onOpenDisable: (method: "totp" | "email") => void;
}

export function TwoFASection({
  onOpenSetup,
  onOpenDisable,
}: TwoFASectionProps) {
  const {
    data: twoFAStatusData,
    isLoading: statusLoading,
    isError: statusError,
    refetch,
  } = use2FAStatus();
  const twoFAStatus = twoFAStatusData?.data;

  const handleToggle = (method: "totp" | "email", isEnabled: boolean) => {
    if (isEnabled) {
      onOpenDisable(method);
    } else {
      onOpenSetup(method);
    }
  };

  if (statusLoading) {
    return (
      <div>
        <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Two-Factor Authentication
        </h2>
        <div
          aria-busy="true"
          aria-label="Loading two-factor status"
          className="space-y-3 rounded-xl border border-border/80 bg-card p-4 shadow-xs"
        >
          <Skeleton className="h-12 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (statusError) {
    return (
      <div>
        <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Two-Factor Authentication
        </h2>
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card p-4 shadow-xs"
        >
          <p className="text-sm text-foreground">
            Could not load two-factor authentication status.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Two-Factor Authentication
      </h2>
      <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <Smartphone className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                Authenticator App (TOTP)
              </p>
              <p className="text-xs text-muted-foreground">
                Use an app like Google Authenticator or Authy to generate
                verification codes
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!statusLoading && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  twoFAStatus?.totpEnabled
                    ? "bg-success-soft text-success-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {twoFAStatus?.totpEnabled ? (
                  <>
                    <Check className="h-3 w-3" /> On
                  </>
                ) : (
                  "Off"
                )}
              </span>
            )}
            <Button
              type="button"
              variant={twoFAStatus?.totpEnabled ? "destructive" : "outline"}
              size="sm"
              className="gap-1.5"
              onClick={() => handleToggle("totp", !!twoFAStatus?.totpEnabled)}
              disabled={statusLoading}
            >
              {twoFAStatus?.totpEnabled ? "Disable" : "Enable"}
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <Mail className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                Email Verification Codes
              </p>
              <p className="text-xs text-muted-foreground">
                Receive a secure one-time passcode on your registered email
                address
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!statusLoading && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  twoFAStatus?.emailEnabled
                    ? "bg-success-soft text-success-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {twoFAStatus?.emailEnabled ? (
                  <>
                    <Check className="h-3 w-3" /> On
                  </>
                ) : (
                  "Off"
                )}
              </span>
            )}
            <Button
              type="button"
              variant={twoFAStatus?.emailEnabled ? "destructive" : "outline"}
              size="sm"
              className="gap-1.5"
              onClick={() => handleToggle("email", !!twoFAStatus?.emailEnabled)}
              disabled={statusLoading}
            >
              {twoFAStatus?.emailEnabled ? "Disable" : "Enable"}
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
export default TwoFASection;
