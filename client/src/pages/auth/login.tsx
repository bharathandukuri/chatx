import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useAuth from "@/context/auth.context";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { MfaVerification } from "@/components/auth/MfaVerification";

function getSafeRedirectTarget(state: unknown): string {
  const from =
    state && typeof state === "object" && "from" in state
      ? (state as { from?: unknown }).from
      : undefined;

  if (
    typeof from === "string" &&
    from.startsWith("/") &&
    !from.startsWith("//") &&
    !from.startsWith("/auth")
  ) {
    return from;
  }

  return "/";
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setAuth } = useAuth();

  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaAllowedMethods, setMfaAllowedMethods] = useState<
    ("totp" | "email")[]
  >([]);
  const [announcement, setAnnouncement] = useState<string | null>(null);

  const handleMfaRequired = (data: {
    mfaToken: string;
    allowedMethods: ("totp" | "email")[];
  }) => {
    setMfaToken(data.mfaToken);
    setMfaAllowedMethods(data.allowedMethods);
    setAnnouncement("Two-factor authentication is required to finish signing in.");
  };

  const handleSuccessLogin = (accessToken: string) => {
    setAuth(accessToken);
    navigate(getSafeRedirectTarget(location.state), { replace: true });
  };

  const handleCancelMfa = () => {
    setMfaToken(null);
    setMfaAllowedMethods([]);
    setAnnouncement("Returned to sign in form.");
  };

  return (
    <AuthLayoutShell announcement={announcement}>
      {!mfaToken ? (
        <LoginForm
          onSuccessMfaRequired={handleMfaRequired}
          onSuccessLogin={handleSuccessLogin}
          onAnnouncement={setAnnouncement}
        />
      ) : (
        <MfaVerification
          key={mfaToken}
          mfaToken={mfaToken}
          allowedMethods={mfaAllowedMethods}
          onSuccess={handleSuccessLogin}
          onCancel={handleCancelMfa}
          onAnnouncement={setAnnouncement}
        />
      )}
    </AuthLayoutShell>
  );
}
