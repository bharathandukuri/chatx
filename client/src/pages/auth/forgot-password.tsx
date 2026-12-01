import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useGetMe } from "@/api/hooks/user";
import useAuth from "@/context/auth.context";
import { resolveForgotPasswordPrefill } from "@/lib/forgot-password-prefill";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const { isAuthenticated } = useAuth();
  const { data: meData } = useGetMe();
  const location = useLocation();

  const signedInEmail = meData?.data?.user?.email;
  const prefillEmail = resolveForgotPasswordPrefill({
    isAuthenticated,
    signedInEmail,
    routerState: location.state,
  });

  return (
    <AuthLayoutShell announcement={announcement}>
      <ForgotPasswordForm
        key={prefillEmail || (isAuthenticated ? "auth" : "guest")}
        initialEmail={prefillEmail}
        isAuthenticated={isAuthenticated}
        onAnnouncement={setAnnouncement}
      />
    </AuthLayoutShell>
  );
}
