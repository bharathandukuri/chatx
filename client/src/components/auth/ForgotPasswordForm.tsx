import { useState } from "react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { useAppForm } from "@/components/form/hooks";
import { MailHeroIllustration } from "@/components/auth/MailHeroIllustration";
import { useForgotPassword } from "@/api/hooks/auth";
import { getAuthErrorMessage, useCooldown } from "@/lib/auth-feedback";
import {
  forgotPasswordSchema,
  type ForgotPasswordSchemaType,
} from "@/schema/auth.schema";
import {
  AlertCircle,
  ArrowLeft,
  Inbox,
  Info,
  KeyRound,
  Mail,
  RefreshCw,
  Send,
} from "lucide-react";

interface ForgotPasswordFormProps {
  initialEmail?: string;
  isAuthenticated?: boolean;
  onAnnouncement?: (message: string) => void;
}

const GENERIC_FORGOT_CONFIRMATION =
  "If an account matches that email address, we've sent a password reset link. Check your inbox and spam folder.";

export function ForgotPasswordForm({
  initialEmail = "",
  isAuthenticated = false,
  onAnnouncement,
}: ForgotPasswordFormProps) {
  const { mutateAsync: forgotPasswordAsync, isPending } = useForgotPassword();
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldown(60);

  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const requestReset = async (rawEmail: string) => {
    const normalized = rawEmail.trim();
    setFormError(null);

    try {
      await forgotPasswordAsync({ email: normalized });
      setSubmittedEmail(normalized);
      startCooldown(60);
      onAnnouncement?.(GENERIC_FORGOT_CONFIRMATION);
    } catch (error) {
      const msg = getAuthErrorMessage(
        error,
        "Could not send password reset email right now."
      );
      setFormError(msg);
      onAnnouncement?.(msg);
    }
  };

  const form = useAppForm({
    defaultValues: { email: initialEmail } satisfies ForgotPasswordSchemaType,
    validators: {
      onSubmit: forgotPasswordSchema,
      onBlur: forgotPasswordSchema,
    },
    onSubmit: async ({ value }) => {
      if (isCoolingDown) return;
      await requestReset(value.email);
    },
  });

  const handleResendFromSuccess = async () => {
    if (!submittedEmail || isPending || isCoolingDown) return;
    await requestReset(submittedEmail);
  };

  const backTarget = isAuthenticated ? "/settings/account" : "/auth/login";
  const backLabel = isAuthenticated ? "Back to account settings" : "Back to sign in";

  if (submittedEmail !== null) {
    return (
      <>
        <CardHeader className="space-y-3 pb-2 text-center">
          <MailHeroIllustration variant="sent" />

          <div className="space-y-1.5">
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Check your email
            </CardTitle>
            <CardDescription className="mx-auto max-w-sm leading-relaxed">
              {GENERIC_FORGOT_CONFIRMATION}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {isAuthenticated && (
            <Alert className="border-amber-500/35 bg-amber-500/10 text-amber-950 dark:text-amber-100">
              <Info className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <AlertTitle>Signed-in security notice</AlertTitle>
              <AlertDescription className="text-amber-900/85 dark:text-amber-100/80">
                Finishing a password reset will sign you out of all active devices and sessions.
              </AlertDescription>
            </Alert>
          )}

          {formError && (
            <Alert variant="destructive" className="border-destructive/40 bg-destructive-soft/80">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Unable to resend link</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2.5">
            <Button
              asChild
              size="lg"
              className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              <Link to={backTarget}>
                <ArrowLeft className="h-4 w-4" /> {backLabel}
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isPending || isCoolingDown}
              onClick={() => void handleResendFromSuccess()}
              className="h-10 w-full rounded-xl tabular-nums focus-visible:ring-2 focus-visible:ring-ring disabled:border-border disabled:bg-muted/45 disabled:text-muted-foreground disabled:opacity-100 motion-reduce:transition-none"
            >
              {isPending ? (
                <>
                  <Spinner className="h-4 w-4" /> Sending link…
                </>
              ) : isCoolingDown ? (
                `Send reset link again in ${secondsLeft}s`
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" /> Send reset link again
                </>
              )}
            </Button>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <Inbox className="h-3.5 w-3.5 shrink-0" />
            <span>Did you check your spam folder?</span>
          </p>
        </CardContent>

        <CardFooter className="justify-center border-t border-border/50 pt-4">
          <button
            type="button"
            onClick={() => {
              setSubmittedEmail(null);
              setFormError(null);
            }}
            className="rounded-sm text-xs font-medium text-primary-text underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Try a different email address
          </button>
        </CardFooter>
      </>
    );
  }

  return (
    <>
      <CardHeader className="space-y-3 pb-3 text-left">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] text-[var(--bubble-quote-accent)] shadow-xs">
          <KeyRound className="h-5 w-5" />
        </div>
        <div className="space-y-1.5">
          <CardTitle className="font-heading text-2xl font-bold tracking-tight">
            Forgot password?
          </CardTitle>
          <CardDescription className="leading-relaxed">
            Enter your account email and we&apos;ll send you instructions to reset your password.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {isAuthenticated && (
          <Alert className="border-amber-500/35 bg-amber-500/10 text-amber-950 dark:text-amber-100">
            <Info className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <AlertTitle>Signed-in security notice</AlertTitle>
            <AlertDescription className="text-amber-900/85 dark:text-amber-100/80">
              Resetting your password will sign you out of all active devices and sessions.
            </AlertDescription>
          </Alert>
        )}

        {formError && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive-soft/80">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Unable to process request</AlertTitle>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        <form.AppForm>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              form.handleSubmit();
            }}
            className="space-y-4"
          >
            <FieldGroup>
              <form.AppField
                name="email"
                children={(field) => (
                  <field.Input
                    label="Email address"
                    type="email"
                    autoComplete="email"
                    icon={Mail}
                    placeholder="you@example.com"
                  />
                )}
              />
            </FieldGroup>

            <form.Subscribe
              selector={(s) => [s.canSubmit, s.isSubmitting, s.values.email]}
            >
              {([canSubmit, isSubmitting, email]) => (
                <Button
                  type="submit"
                  size="lg"
                  className="h-10 w-full rounded-xl tabular-nums shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
                  disabled={
                    !email || !canSubmit || Boolean(isSubmitting) || isCoolingDown
                  }
                >
                  {isSubmitting ? (
                    <>
                      <Spinner className="h-4 w-4" /> Sending link…
                    </>
                  ) : isCoolingDown ? (
                    `Send again in ${secondsLeft}s`
                  ) : (
                    <>
                      <Send className="h-4 w-4" /> Send reset link
                    </>
                  )}
                </Button>
              )}
            </form.Subscribe>
          </form>
        </form.AppForm>
      </CardContent>

      <CardFooter className="border-t border-border/50 pt-4">
        <Link
          to={backTarget}
          className="inline-flex w-full items-center justify-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft className="h-4 w-4" /> {backLabel}
        </Link>
      </CardFooter>
    </>
  );
}
export default ForgotPasswordForm;
