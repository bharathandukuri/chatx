import { useState } from "react";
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
import { useForgotPassword } from "@/api/hooks/auth";
import { getAuthErrorMessage, useCooldown } from "@/lib/auth-feedback";
import {
  forgotPasswordSchema,
  type ForgotPasswordSchemaType,
} from "@/schema/auth.schema";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Info,
  KeyRound,
  Mail,
  Send,
} from "lucide-react";
import { Link } from "react-router-dom";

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
  const { mutateAsync: forgotPasswordAsync } = useForgotPassword();
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldown(60);

  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const form = useAppForm({
    defaultValues: { email: initialEmail } satisfies ForgotPasswordSchemaType,
    validators: {
      onSubmit: forgotPasswordSchema,
      onBlur: forgotPasswordSchema,
    },
    onSubmit: async ({ value }) => {
      if (isCoolingDown) return;
      setFormError(null);

      try {
        await forgotPasswordAsync({ email: value.email.trim() });
        setSubmitted(true);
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
    },
  });

  return (
    <>
      <CardHeader className="space-y-2 pb-4 text-left">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <KeyRound className="h-5 w-5" />
        </div>
        <CardTitle className="font-heading text-2xl font-bold tracking-tight">
          Forgot password?
        </CardTitle>
        <CardDescription>
          Enter your email address and we&apos;ll send you a link to reset your password.
        </CardDescription>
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
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Unable to process request</AlertTitle>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        {submitted && (
          <Alert className="border-emerald-500/35 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle>Reset link requested</AlertTitle>
            <AlertDescription className="text-emerald-900/85 dark:text-emerald-100/80">
              {GENERIC_FORGOT_CONFIRMATION}
            </AlertDescription>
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
                    label="Email"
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
                  className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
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
                      <Send className="h-4 w-4" />{" "}
                      {submitted ? "Send reset link again" : "Send reset link"}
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
          to={isAuthenticated ? "/settings/account" : "/auth/login"}
          className="inline-flex w-full items-center justify-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft className="h-4 w-4" />{" "}
          {isAuthenticated ? "Back to account settings" : "Back to sign in"}
        </Link>
      </CardFooter>
    </>
  );
}
export default ForgotPasswordForm;
