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
import { useLogin, useResendVerification } from "@/api/hooks/auth";
import { getAuthErrorMessage, useCooldown } from "@/lib/auth-feedback";
import { loginSchema, type LoginSchemaType } from "@/schema/auth.schema";
import { RESPONSE_CODE } from "@/types/api";
import type { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";
import {
  AlertCircle,
  CheckCircle2,
  LockKeyhole,
  LogIn,
  Mail,
  MailWarning,
  RefreshCw,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

interface LoginFormProps {
  onSuccessMfaRequired: (data: {
    mfaToken: string;
    allowedMethods: ("totp" | "email")[];
  }) => void;
  onSuccessLogin: (accessToken: string) => void;
  onAnnouncement?: (message: string) => void;
}

export function LoginForm({
  onSuccessMfaRequired,
  onSuccessLogin,
  onAnnouncement,
}: LoginFormProps) {
  const { mutateAsync: loginAsync } = useLogin();
  const resendVerification = useResendVerification();
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldown(60);

  const [formError, setFormError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resendConfirmed, setResendConfirmed] = useState(false);

  const form = useAppForm({
    defaultValues: {
      email: "",
      password: "",
    } satisfies LoginSchemaType,

    validators: {
      onSubmit: loginSchema,
      onBlur: loginSchema,
    },

    onSubmit: async ({ value }) => {
      setFormError(null);
      setUnverifiedEmail(null);
      setResendConfirmed(false);

      try {
        const data = await loginAsync(value);
        const resData = data.data;
        if (resData?.mfaRequired) {
          onSuccessMfaRequired({
            mfaToken: resData.mfaToken,
            allowedMethods: resData.allowedMethods,
          });
        } else {
          const { accessToken } = (data.data ?? {}) as {
            accessToken: string;
          };
          onSuccessLogin(accessToken);
          toast.success(data.message ?? "Welcome back!");
        }
      } catch (err) {
        const axiosErr = err as AxiosError<ApiResponse>;
        const code = axiosErr?.response?.data?.code;

        if (code === RESPONSE_CODE.EMAIL_NOT_VERIFIED) {
          const normalized = value.email.trim();
          setUnverifiedEmail(normalized);
          onAnnouncement?.(
            "Your email address is not verified yet. You can resend the verification link below."
          );
        } else {
          const msg = getAuthErrorMessage(err, "Sign in failed. Please check your credentials.");
          setFormError(msg);
          onAnnouncement?.(msg);
        }
      }
    },
  });

  const handleResendVerification = async () => {
    if (!unverifiedEmail || isCoolingDown || resendVerification.isPending) {
      return;
    }

    try {
      await resendVerification.mutateAsync(unverifiedEmail);
      setResendConfirmed(true);
      startCooldown(60);
      onAnnouncement?.("If an unverified account exists for that email, a verification link has been sent.");
    } catch (err) {
      const msg = getAuthErrorMessage(
        err,
        "Unable to send verification email right now."
      );
      setFormError(msg);
      onAnnouncement?.(msg);
    }
  };

  return (
    <>
      <CardHeader className="space-y-1.5 pb-4 text-left">
        <CardTitle className="font-heading text-2xl font-bold tracking-tight">
          Sign in
        </CardTitle>
        <CardDescription>
          Welcome back — enter your details to continue
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {formError && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Unable to sign in</AlertTitle>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        {unverifiedEmail && (
          <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-950 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100">
            <MailWarning className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <AlertTitle>Verify your email before signing in</AlertTitle>
            <AlertDescription className="space-y-3 text-amber-900/90 dark:text-amber-100/85">
              <p>
                Your account for{" "}
                <span className="font-medium break-all">{unverifiedEmail}</span>{" "}
                needs email verification first.
              </p>

              {resendConfirmed && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-teal-800 dark:text-teal-300">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  Verification email requested. Check your inbox and spam folder.
                </p>
              )}

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleResendVerification()}
                disabled={resendVerification.isPending || isCoolingDown}
                className="h-8 border-amber-500/40 bg-background/80 text-xs font-medium hover:bg-background focus-visible:ring-2 focus-visible:ring-ring"
              >
                {resendVerification.isPending ? (
                  <>
                    <Spinner className="h-3.5 w-3.5" /> Sending link…
                  </>
                ) : isCoolingDown ? (
                  `Resend again in ${secondsLeft}s`
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" /> Resend verification email
                  </>
                )}
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <form.AppForm>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              form.handleSubmit();
            }}
            className="space-y-5"
          >
            <FieldGroup className="gap-4">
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

              <div className="space-y-2">
                <form.AppField
                  name="password"
                  children={(field) => (
                    <field.Input
                      label="Password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      icon={LockKeyhole}
                    />
                  )}
                />
                <div className="flex justify-end">
                  <Link
                    to="/auth/forgot-password"
                    className="rounded-sm text-xs font-medium text-primary-text underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              <form.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting]}>
                {([canSubmit, isSubmitting]) => (
                  <Button
                    type="submit"
                    size="lg"
                    className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
                    disabled={!canSubmit || isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Spinner className="h-4 w-4" /> Signing in…
                      </>
                    ) : (
                      <>
                        <LogIn className="h-4 w-4" /> Sign in
                      </>
                    )}
                  </Button>
                )}
              </form.Subscribe>
            </FieldGroup>
          </form>
        </form.AppForm>
      </CardContent>

      <CardFooter className="flex-col gap-2 border-t border-border/50 pt-4">
        <p className="w-full text-center text-sm text-muted-foreground">
          New to ChatX?{" "}
          <Link
            to="/auth/register"
            className="rounded-sm font-medium text-primary-text underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Create an account
          </Link>
        </p>
        <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground/80">
          <Link
            to="/terms"
            className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Terms of Service
          </Link>
          <span aria-hidden="true">·</span>
          <Link
            to="/privacy"
            className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Privacy Policy
          </Link>
        </p>
      </CardFooter>
    </>
  );
}
export default LoginForm;
