import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Monitor } from "lucide-react";
import { useGetMe } from "@/api/hooks/user";
import { Button } from "@/components/ui/button";
import { useDialogParam } from "@/hooks/use-dialog-param";
import { TwoFASection } from "./TwoFASection";
import { PrivacySection } from "./PrivacySection";
import { BlockedUsersSection } from "./BlockedUsersSection";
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
      <div>
        <h1 className="text-xl font-bold tracking-tight">Privacy &amp; Security</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage two-factor authentication, privacy controls, active sessions,
          and blocked users.
        </p>
      </div>

      <TwoFASection
        onOpenSetup={handleOpenSetup}
        onOpenDisable={handleOpenDisable}
      />

      <PrivacySection currentUser={currentUser} />

      <div>
        <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Sessions
        </h2>
        <div className="rounded-xl border border-border/50 bg-card shadow-xs">
          <div className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                <Monitor className="h-4.5 w-4.5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium">Active Sessions</p>
                <p className="text-xs text-muted-foreground">
                  Review signed-in devices and revoke access anytime
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" className="shrink-0 gap-1.5" asChild>
              <Link to="/settings/sessions">
                Manage <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <BlockedUsersSection />

      <div className="rounded-xl border border-border/50 bg-card p-4 shadow-xs">
        <p className="text-sm font-medium">Legal &amp; Data Practices</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Review how ChatX handles messages, sessions, and account deletion in
          our{" "}
          <Link
            to="/privacy"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link
            to="/terms"
            className="font-medium text-primary underline-offset-4 hover:underline"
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
