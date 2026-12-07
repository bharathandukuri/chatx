import { useState } from "react";
import { Link } from "react-router-dom";
import { Ban, ChevronRight, Monitor } from "lucide-react";
import { useGetMe } from "@/api/hooks/user";
import { Button } from "@/components/ui/button";
import { SettingsPageHeader } from "@/components/settings/SettingsPageHeader";
import { useDialogParam } from "@/hooks/use-dialog-param";
import { TwoFASection } from "./TwoFASection";
import { PrivacySection } from "./PrivacySection";
import { TwoFASetupDialog } from "./TwoFASetupDialog";
import { TwoFADisableDialog } from "./TwoFADisableDialog";

type SecurityDialog = "2fa-setup" | "2fa-disable";

export function PrivacySecurityTab() {
  const { data: meData } = useGetMe();
  const currentUser = meData?.data?.user;

  const { activeDialog, openDialog, closeDialog } =
    useDialogParam<SecurityDialog>();

  const [twoFAMethod, setTwoFAMethod] = useState<"totp" | "email">("totp");

  const handleOpenSetup = (method: "totp" | "email") => {
    setTwoFAMethod(method);
    openDialog("2fa-setup");
  };

  const handleOpenDisable = (method: "totp" | "email") => {
    setTwoFAMethod(method);
    openDialog("2fa-disable");
  };

  return (
    <div className="animate-in space-y-6 duration-300 fade-in">
      <SettingsPageHeader
        title="Privacy & Security"
        description="Manage two-factor authentication, visibility controls, active sessions, and blocked accounts."
      />

      <TwoFASection
        onOpenSetup={handleOpenSetup}
        onOpenDisable={handleOpenDisable}
      />

      <PrivacySection currentUser={currentUser} />

      <div className="space-y-3">
        <h2 className="px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Access &amp; Safety
        </h2>
        <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                <Monitor className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  Active Sessions
                </p>
                <p className="text-xs text-muted-foreground">
                  Review signed-in devices and revoke access anytime
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5"
              asChild
            >
              <Link to="/settings/sessions">
                Manage <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                <Ban className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  Blocked Users
                </p>
                <p className="text-xs text-muted-foreground">
                  View and unblock accounts you restricted
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5"
              asChild
            >
              <Link to="/settings/blocked">
                Manage <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
        <p className="text-sm font-medium text-foreground">
          Legal &amp; Data Practices
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Review how ChatX handles messages, sessions, and account deletion in
          our{" "}
          <Link
            to="/privacy"
            className="font-medium text-primary-text underline-offset-4 hover:underline"
          >
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link
            to="/terms"
            className="font-medium text-primary-text underline-offset-4 hover:underline"
          >
            Terms of Service
          </Link>
          .
        </p>
      </div>

      <TwoFASetupDialog
        open={activeDialog === "2fa-setup"}
        onClose={closeDialog}
        currentUserEmail={currentUser?.email}
      />

      <TwoFADisableDialog
        open={activeDialog === "2fa-disable"}
        onClose={closeDialog}
        method={twoFAMethod}
      />
    </div>
  );
}
export default PrivacySecurityTab;
