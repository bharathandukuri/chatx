import { use2FAStatus } from "@/api/hooks/user";
import { Button } from "@/components/ui/button";
import { Smartphone, Mail, Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface TwoFASectionProps {
  onOpenSetup: (method: "totp" | "email") => void;
  onOpenDisable: (method: "totp" | "email") => void;
}

export function TwoFASection({
  onOpenSetup,
  onOpenDisable,
}: TwoFASectionProps) {
  const { data: twoFAStatusData, isLoading: statusLoading } = use2FAStatus();
  const twoFAStatus = twoFAStatusData?.data;

  const handleToggle = (method: "totp" | "email", isEnabled: boolean) => {
    if (isEnabled) {
      onOpenDisable(method);
    } else {
      onOpenSetup(method);
    }
  };

  return (
    <div>
      <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Two-Factor Authentication
      </h2>
      <div className="divide-y divide-border/50 rounded-xl border border-border/50 bg-card shadow-xs">
        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Smartphone className="h-4.5 w-4.5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">Authenticator App (TOTP)</p>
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
                    ? "bg-teal-500/15 text-teal-800 dark:text-teal-300"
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
              variant="outline"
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

        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Mail className="h-4.5 w-4.5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">Email Verification Codes</p>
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
                    ? "bg-teal-500/15 text-teal-800 dark:text-teal-300"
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
              variant="outline"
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
