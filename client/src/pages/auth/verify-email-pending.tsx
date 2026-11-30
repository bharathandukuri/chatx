import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { useResendVerification } from "@/api/hooks/auth";
import { getAuthErrorMessage, useCooldown } from "@/lib/auth-feedback";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Mail,
  MailOpen,
  RefreshCw,
} from "lucide-react";

function getRouterEmail(state: unknown): string | null {
  if (!state || typeof state !== "object" || !("email" in state)) {
    return null;
  }
  const raw = (state as { email?: unknown }).email;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const GENERIC_RESEND_CONFIRMATION =
  "If an unverified account exists for that email address, a fresh verification link is on its way.";

export default function VerifyEmailPendingPage() {
  const location = useLocation();
  const routerEmail = getRouterEmail(location.state);

  const [manualEmail, setManualEmail] = useState("");
  const [confirmationText, setConfirmationText] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string | null>(null);

  const { mutateAsync: resendAsync, isPending } = useResendVerification();
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldown(60);

  const handleResend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isPending || isCoolingDown) return;

    const target = (routerEmail ?? manualEmail).trim();
    if (!target) {
      const msg = "Please enter your email address first.";
      setErrorMessage(msg);
      setAnnouncement(msg);
      return;
    }

    setErrorMessage(null);
    setConfirmationText(null);

    try {
      await resendAsync(target);
      setConfirmationText(GENERIC_RESEND_CONFIRMATION);
      startCooldown(60);
      setAnnouncement(GENERIC_RESEND_CONFIRMATION);
    } catch (err) {
      const msg = getAuthErrorMessage(
        err,
        "Unable to send verification email right now. Please try again."
      );
      setErrorMessage(msg);
      setAnnouncement(msg);
    }
  };

  return (
    <AuthLayoutShell announcement={announcement}>
      <CardHeader className="space-y-2 pb-4 text-left">
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <MailOpen className="h-5 w-5" />
        </div>
        <CardTitle className="font-heading text-2xl font-bold tracking-tight">
          Check your inbox
        </CardTitle>
        <CardDescription>
          {routerEmail ? (
            <>
              We sent a verification link to{" "}
              <span className="font-medium text-foreground break-all">
                {routerEmail}
              </span>
              . Open the link in your email to activate your account.
            </>
          ) : (
            "Enter the email address you registered with to request another verification link."
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {errorMessage && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Could not resend email</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {confirmationText && (
          <Alert className="border-emerald-500/35 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle>Check your inbox</AlertTitle>
            <AlertDescription className="text-emerald-900/85 dark:text-emerald-100/80">
              {confirmationText}
            </AlertDescription>
          </Alert>
        )}

        {routerEmail ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => void handleResend()}
            disabled={isPending || isCoolingDown}
            className="h-10 w-full rounded-xl focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            {isPending ? (
              <>
                <Spinner className="h-4 w-4" /> Sending…
              </>
            ) : isCoolingDown ? (
              `Resend verification email in ${secondsLeft}s`
            ) : (
              <>
                <RefreshCw className="h-4 w-4" /> Resend verification email
              </>
            )}
          </Button>
        ) : (
          <form onSubmit={handleResend} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pending-verify-email">Email address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="pending-verify-email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={manualEmail}
                  onChange={(e) => {
                    setManualEmail(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  disabled={isPending}
                  className="h-10 rounded-xl pl-9"
                />
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={isPending || isCoolingDown}
              className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              {isPending ? (
                <>
                  <Spinner className="h-4 w-4" /> Sending…
                </>
              ) : isCoolingDown ? (
                `Resend again in ${secondsLeft}s`
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" /> Send verification link
                </>
              )}
            </Button>
          </form>
        )}
      </CardContent>

      <CardFooter className="border-t border-border/50 pt-4">
        <Link
          to="/auth/login"
          className="inline-flex w-full items-center justify-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
      </CardFooter>
    </AuthLayoutShell>
  );
}
