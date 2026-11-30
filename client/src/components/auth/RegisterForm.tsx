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
import { useRegister } from "@/api/hooks/auth";
import { getAuthErrorMessage } from "@/lib/auth-feedback";
import { registerSchema, type RegisterSchemaType } from "@/schema/auth.schema";
import { RESPONSE_CODE } from "@/types/api";
import type { ApiResponse } from "@/types/api";
import type { AxiosError } from "axios";
import { AlertCircle, LockKeyhole, Mail, User, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

interface RegisterFormProps {
  onSuccess: (email: string) => void;
  onAnnouncement?: (message: string) => void;
}

export function RegisterForm({ onSuccess, onAnnouncement }: RegisterFormProps) {
  const { mutateAsync: registerAsync } = useRegister();
  const [formError, setFormError] = useState<string | null>(null);

  const form = useAppForm({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    } satisfies RegisterSchemaType,

    validators: {
      onChange: registerSchema,
      onBlur: registerSchema,
      onSubmit: registerSchema,
    },

    onSubmit: async ({ value }) => {
      setFormError(null);
      const email = value.email.trim();
      try {
        const data = await registerAsync({
          name: value.name.trim(),
          email,
          password: value.password,
        });
        toast.success(data.message ?? "Account created! Check your inbox.");
        onSuccess(email);
      } catch (err) {
        const axiosErr = err as AxiosError<ApiResponse>;
        const code = axiosErr?.response?.data?.code;
        const msg =
          code === RESPONSE_CODE.EMAIL_ALREADY_EXISTS
            ? "This email address is already in use. Try signing in or resetting your password."
            : getAuthErrorMessage(err, "Registration failed. Please try again.");
        setFormError(msg);
        onAnnouncement?.(msg);
      }
    },
  });

  return (
    <>
      <CardHeader className="space-y-1.5 pb-4 text-left">
        <CardTitle className="font-heading text-2xl font-bold tracking-tight">
          Create your account
        </CardTitle>
        <CardDescription>
          Get started with fast direct and group messaging
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {formError && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Could not create account</AlertTitle>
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
              <form.AppField
                name="name"
                children={(field) => (
                  <field.Input
                    label="Full Name"
                    autoComplete="name"
                    icon={User}
                    placeholder="Alex Morgan"
                  />
                )}
              />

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

              <div className="space-y-2.5">
                <form.AppField
                  name="password"
                  children={(field) => (
                    <field.Input
                      label="Password"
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
                    label="Confirm Password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    icon={LockKeyhole}
                  />
                )}
              />
            </FieldGroup>

            <form.Subscribe
              selector={(s) => [s.canSubmit, s.isSubmitting, s.values.name, s.values.email, s.values.password, s.values.confirmPassword]}
            >
              {([canSubmit, isSubmitting, name, email, password, confirmPassword]) => {
                const hasValues =
                  Boolean(name) &&
                  Boolean(email) &&
                  Boolean(password) &&
                  Boolean(confirmPassword);
                return (
                  <Button
                    type="submit"
                    size="lg"
                    className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
                    disabled={!hasValues || !canSubmit || Boolean(isSubmitting)}
                  >
                    {isSubmitting ? (
                      <>
                        <Spinner className="h-4 w-4" /> Creating account…
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" /> Create account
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
        <p className="w-full text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            to="/auth/login"
            className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Sign in
          </Link>
        </p>
      </CardFooter>
    </>
  );
}
export default RegisterForm;
