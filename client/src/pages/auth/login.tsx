import { useState } from "react";
import { Card } from "@/components/ui/card";
import { MessageSquare } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import useAuth from "@/context/auth.context";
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
  const [mfaAllowedMethods, setMfaAllowedMethods] = useState<("totp" | "email")[]>([]);

  const handleMfaRequired = (data: { mfaToken: string; allowedMethods: ("totp" | "email")[] }) => {
    setMfaToken(data.mfaToken);
    setMfaAllowedMethods(data.allowedMethods);
  };

  const handleSuccessLogin = (accessToken: string) => {
    setAuth(accessToken);
    navigate(getSafeRedirectTarget(location.state), { replace: true });
  };

  const handleCancelMfa = () => {
    setMfaToken(null);
    setMfaAllowedMethods([]);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-125 w-125 -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute right-0 bottom-0 h-72 w-72 rounded-full bg-primary/8 blur-[100px]" />
        <div className="absolute top-1/2 left-0 h-72 w-72 rounded-full bg-violet-500/6 blur-[100px]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary shadow-lg shadow-primary/30">
            <MessageSquare className="h-6 w-6 text-primary-foreground" />
          </div>
          <span className="text-2xl font-bold tracking-tight">ChatX</span>
        </div>

        <Card className="border-border/50 bg-card/80 shadow-2xl backdrop-blur-sm">
          {!mfaToken ? (
            <LoginForm
              onSuccessMfaRequired={handleMfaRequired}
              onSuccessLogin={handleSuccessLogin}
            />
          ) : (
            <MfaVerification
              mfaToken={mfaToken}
              allowedMethods={mfaAllowedMethods}
              onSuccess={handleSuccessLogin}
              onCancel={handleCancelMfa}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
