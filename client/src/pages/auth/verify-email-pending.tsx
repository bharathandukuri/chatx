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
  Inbox,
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
  {
    step: 1,
    title: "Open the email",
    detail: "Look for our message in your inbox.",
  },
  {
    step: 2,
    title: "Click the link",
    detail: "Select the link to activate your account.",
  },
  {
    step: 3,
    title: "You're in",
    detail: "Return to ChatX and start messaging.",
  },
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
    <AuthLayoutShell
      announcement={announcement}
      cardClassName="gap-3.5 py-5 sm:gap-5 sm:py-6"
    >
      <CardHeader className="space-y-2.5 pb-2 text-center sm:space-y-3 sm:pb-3">
        <MailHeroIllustration variant="inbox" />

        <div className="space-y-1.5">
          <CardTitle className="font-heading text-2xl font-bold tracking-tight">
            Check your inbox
          </CardTitle>
          <CardDescription>
            {routerEmail
              ? "We sent a verification link to confirm your account:"
              : "Enter the email address you registered with to request a new verification link."}
          </CardDescription>
        </div>

        {routerEmail && (
          <div className="flex flex-col items-center gap-1.5 pt-0.5">
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] px-3.5 py-1.5 text-sm font-medium text-[var(--bubble-sent-foreground)]">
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

      <CardContent className="space-y-3 sm:space-y-4">
        <ol
          aria-label="Verification steps"
          className="space-y-2 rounded-2xl border border-border bg-muted/55 p-3 text-left sm:space-y-2.5 sm:p-3.5"
        >
          {INBOX_STEPS.map((item) => (
            <li key={item.step} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] text-xs font-bold tabular-nums text-[var(--bubble-sent-foreground)]"
              >
                {item.step}
              </span>
              <div className="min-w-0 text-xs leading-relaxed">
                <p className="font-semibold text-foreground">{item.title}</p>
                <p className="text-muted-foreground">{item.detail}</p>
              </div>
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
            <AlertTitle>Verification link sent</AlertTitle>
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

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void handleResend()}
              disabled={isPending || isCoolingDown}
              className="h-10 w-full rounded-xl tabular-nums focus-visible:ring-2 focus-visible:ring-ring disabled:border-border disabled:bg-muted/45 disabled:text-muted-foreground disabled:opacity-100 motion-reduce:transition-none"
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

            <div className="space-y-2.5">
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
                  `Resend again in ${secondsLeft}s`
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" /> Send verification link
                  </>
                )}
              </Button>

              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-10 w-full rounded-xl focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <a href="mailto:">
                  <ExternalLink className="h-4 w-4" /> Open your email app
                </a>
              </Button>
            </div>
          </form>
        )}

        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <Inbox className="h-3.5 w-3.5 shrink-0" />
          <span>Can&apos;t see it? Check your spam or junk folder.</span>
        </p>
      </CardContent>

      <CardFooter className="flex-col gap-2 border-t border-border/50 pt-4">
        {!routerEmail && (
          <p className="text-center text-xs text-muted-foreground">
            Wrong email?{" "}
            <Link
              to="/auth/register"
              className="rounded-sm font-medium text-primary-text underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              Use a different one
            </Link>
          </p>
        )}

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
