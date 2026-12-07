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
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import { useResetPassword } from "@/api/hooks/auth";
import { getAuthErrorMessage } from "@/lib/auth-feedback";
import {
  resetPasswordSchema,
  type ResetPasswordSchemaType,
} from "@/schema/auth.schema";
import { RESPONSE_CODE, type ApiResponse } from "@/types/api";
import type { AxiosError } from "axios";
import {
  AlertCircle,
  ArrowLeft,
  LockKeyhole,
  RotateCcw,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

interface ResetPasswordFormProps {
  token: string;
  onSuccess: () => void;
  onTokenRejected?: (status: "invalid" | "expired", message?: string) => void;
  onAnnouncement?: (message: string) => void;
}

export function ResetPasswordForm({
  token,
  onSuccess,
  onTokenRejected,
  onAnnouncement,
}: ResetPasswordFormProps) {
  const { mutateAsync: resetPasswordAsync } = useResetPassword();
  const [formError, setFormError] = useState<string | null>(null);

  const form = useAppForm({
    defaultValues: {
      token,
      password: "",
      confirmPassword: "",
    } satisfies ResetPasswordSchemaType,
    validators: {
      onChange: resetPasswordSchema,
      onBlur: resetPasswordSchema,
      onSubmit: resetPasswordSchema,
    },
    onSubmit: async ({ value }) => {
      setFormError(null);
      try {
        const data = await resetPasswordAsync({
          token: value.token,
          password: value.password,
        });
        toast.success(
          data.message ?? "Password reset successful. Sign in with your new password."
        );
        onSuccess();
      } catch (error) {
        const axiosErr = error as AxiosError<ApiResponse>;
        const code = axiosErr?.response?.data?.code;
        if (code === RESPONSE_CODE.VERIFICATION_TOKEN_EXPIRED) {
          onTokenRejected?.("expired", axiosErr?.response?.data?.message);
          return;
        }
        if (code === RESPONSE_CODE.INVALID_VERIFICATION_TOKEN) {
          onTokenRejected?.("invalid", axiosErr?.response?.data?.message);
          return;
        }

        const msg = getAuthErrorMessage(error, "Failed to reset password.");
        setFormError(msg);
        onAnnouncement?.(msg);
      }
    },
  });

  return (
    <>
      <CardHeader className="space-y-1.5 pb-4 text-left">
        <CardTitle as="h1" className="font-heading text-2xl font-bold tracking-tight">
          Choose a new password
        </CardTitle>
        <CardDescription>
          Pick a strong password to finish securing your account. All active sessions will be signed out.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {formError && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Reset failed</AlertTitle>
            <AlertDescription>{formError}</AlertDescription>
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
              <div className="space-y-2.5">
                <form.AppField
                  name="password"
                  children={(field) => (
                    <field.Input
                      label="New Password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Create a strong password"
                      icon={LockKeyhole}
                    />
                  )}
                />
                <form.Subscribe selector={(s) => s.values.password}>
                  {(password) => <PasswordStrengthMeter password={password ?? ""} />}
                </form.Subscribe>
              </div>

              <form.AppField
                name="confirmPassword"
                children={(field) => (
                  <field.Input
                    label="Confirm New Password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    icon={LockKeyhole}
                  />
                )}
              />
            </FieldGroup>

            <form.Subscribe
              selector={(s) => [s.canSubmit, s.isSubmitting, s.values.password, s.values.confirmPassword]}
            >
              {([canSubmit, isSubmitting, password, confirmPassword]) => {
                const hasValues = Boolean(password) && Boolean(confirmPassword);
                return (
                  <Button
                    type="submit"
                    size="lg"
                    className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
                    disabled={!hasValues || !canSubmit || Boolean(isSubmitting)}
                  >
                    {isSubmitting ? (
                      <>
                        <Spinner className="h-4 w-4" /> Resetting password…
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-4 w-4" /> Reset password
                      </>
                    )}
                  </Button>
                );
              }}
            </form.Subscribe>
          </form>
        </form.AppForm>
      </CardContent>

      <CardFooter className="border-t border-border/50 pt-4">
        <Link
          to="/auth/login"
          className="inline-flex w-full items-center justify-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
      </CardFooter>
    </>
  );
}
export default ResetPasswordForm;
