import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { useGetMe } from "@/api/hooks/user";
import { PasswordSection } from "./PasswordSection";
import { TwoFASection } from "./TwoFASection";
import { PrivacySection } from "./PrivacySection";
import { BlockedUsersSection } from "./BlockedUsersSection";

import { ChangePasswordDialog } from "./ChangePasswordDialog";
import { ForgotPasswordDialog } from "./ForgotPasswordDialog";
import { TwoFASetupDialog } from "./TwoFASetupDialog";
import { TwoFADisableDialog } from "./TwoFADisableDialog";

type SecurityDialog =
  | "password"
  | "2fa-setup"
  | "2fa-disable"
  | "forgot-password"
  | null;

export function PrivacySecurityTab() {
  const { data: meData } = useGetMe();
  const currentUser = meData?.data?.user;

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const activeDialog = (searchParams.get("dialog") as SecurityDialog) ?? null;

  const [twoFAMethod, setTwoFAMethod] = useState<"totp" | "email">("totp");

  const openDialog = (d: SecurityDialog) => {
    if (d) {
      navigate(`?dialog=${d}`, { replace: true });
    } else {
      navigate(".", { replace: true });
    }
  };

  const closeDialog = () => navigate(".", { replace: true });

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
        <h1 className="text-xl font-bold tracking-tight">Privacy & Security</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your password, two-factor authentication, and privacy settings.
        </p>
      </div>

      <PasswordSection onOpenPasswordDialog={() => openDialog("password")} />

      <TwoFASection
        onOpenSetup={handleOpenSetup}
        onOpenDisable={handleOpenDisable}
      />

      <PrivacySection currentUser={currentUser} />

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

      <ChangePasswordDialog
        open={activeDialog === "password"}
        onClose={closeDialog}
      />

      <ForgotPasswordDialog
        open={activeDialog === "forgot-password"}
        onClose={closeDialog}
        email={currentUser?.email}
      />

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
