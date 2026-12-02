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
import { MailHeroIllustration } from "@/components/auth/MailHeroIllustration";
import { useResendVerification } from "@/api/hooks/auth";
import { getAuthErrorMessage, useCooldown } from "@/lib/auth-feedback";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Mail,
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

const INBOX_STEPS = [
  { step: 1, label: "Open email" },
  { step: 2, label: "Click link" },
  { step: 3, label: "You're in" },
] as const;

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
      <CardHeader className="space-y-3 pb-2 text-center">
        <MailHeroIllustration variant="inbox" compact />

        <div className="space-y-1.5">
          <CardTitle className="font-heading text-2xl font-bold tracking-tight">
            Check your inbox
          </CardTitle>
          <CardDescription>
            {routerEmail
              ? "Click the verification link we sent to:"
              : "Enter your email to request a new verification link."}
          </CardDescription>
        </div>

        {routerEmail && (
          <div className="flex flex-col items-center gap-1 pt-0.5">
            <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] px-3 py-1 text-sm font-medium text-[var(--bubble-sent-foreground)]">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--bubble-quote-accent)]" />
              <span className="break-all">{routerEmail}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Wrong email?{" "}
              <Link
                to="/auth/register"
                className="rounded-sm font-medium text-primary-text underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Use a different one
              </Link>
            </p>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        <ol
          aria-label="Verification steps"
          className="grid grid-cols-3 gap-2 rounded-xl bg-muted/50 px-2.5 py-2.5 text-center"
        >
          {INBOX_STEPS.map((item) => (
            <li key={item.step} className="flex flex-col items-center gap-1">
              <span
                aria-hidden="true"
                className="flex h-5 w-5 items-center justify-center rounded-full border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] text-[11px] font-bold tabular-nums text-[var(--bubble-sent-foreground)]"
              >
                {item.step}
              </span>
              <span className="text-xs font-medium text-foreground">
                {item.label}
              </span>
            </li>
          ))}
        </ol>

        {errorMessage && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive-soft/80">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Could not resend email</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {confirmationText && (
          <Alert className="border-teal-600/35 bg-teal-500/10 text-teal-950 dark:text-teal-100">
            <CheckCircle2 className="h-4 w-4 text-teal-700 dark:text-teal-300" />
            <AlertDescription className="text-teal-900/90 dark:text-teal-100/85">
              {confirmationText}
            </AlertDescription>
          </Alert>
        )}

        {routerEmail ? (
          <div className="space-y-2.5">
            <Button
              asChild
              size="lg"
              className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              <a href="mailto:">
                <ExternalLink className="h-4 w-4" /> Open your email app
              </a>
            </Button>

            <div className="flex flex-col items-center gap-1.5 pt-0.5 text-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleResend()}
                disabled={isPending || isCoolingDown}
                className="h-9 w-full rounded-xl tabular-nums focus-visible:ring-2 focus-visible:ring-ring disabled:border-border disabled:bg-muted/45 disabled:text-muted-foreground disabled:opacity-100 motion-reduce:transition-none"
              >
                {isPending ? (
                  <>
                    <Spinner className="h-3.5 w-3.5" /> Sending…
                  </>
                ) : isCoolingDown ? (
                  `Resend in ${secondsLeft}s`
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" /> Resend verification email
                  </>
                )}
              </Button>

              <p className="text-xs text-muted-foreground">
                Can&apos;t see it? Check your spam folder.
              </p>
            </div>
          </div>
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
              className="h-10 w-full rounded-xl tabular-nums shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              {isPending ? (
                <>
                  <Spinner className="h-4 w-4" /> Sending…
                </>
              ) : isCoolingDown ? (
                `Resend in ${secondsLeft}s`
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" /> Send verification link
                </>
              )}
            </Button>

            <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs text-muted-foreground">
              <span>Check your spam folder</span>
              <span aria-hidden="true">·</span>
              <a
                href="mailto:"
                className="font-medium text-primary-text underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Open your email app
              </a>
            </p>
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
