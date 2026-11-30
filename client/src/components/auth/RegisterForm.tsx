import { useRef, useState } from "react";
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
import {
  AlertCircle,
  CheckCircle2,
  LockKeyhole,
  Mail,
  User,
  UserPlus,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

interface RegisterFormProps {
  onSuccess: (email: string) => void;
  onAnnouncement?: (message: string) => void;
}

export function RegisterForm({ onSuccess, onAnnouncement }: RegisterFormProps) {
  const { mutateAsync: registerAsync } = useRegister();
  const formRef = useRef<HTMLFormElement>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [emailAlreadyExists, setEmailAlreadyExists] = useState(false);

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

    onSubmitInvalid: () => {
      onAnnouncement?.("Please review the highlighted fields before continuing.");
      requestAnimationFrame(() => {
        const firstInvalid = formRef.current?.querySelector<HTMLElement>(
          '[aria-invalid="true"]'
        );
        firstInvalid?.focus();
      });
    },

    onSubmit: async ({ value }) => {
      setFormError(null);
      setEmailAlreadyExists(false);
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
        const isExisting = code === RESPONSE_CODE.EMAIL_ALREADY_EXISTS;
        const msg = isExisting
          ? "An account with this email already exists."
          : getAuthErrorMessage(err, "Registration failed. Please try again.");
        setEmailAlreadyExists(isExisting);
        setFormError(msg);
        onAnnouncement?.(msg);
      }
    },
  });

  return (
    <>
      <CardHeader className="space-y-1 pb-0 text-left">
        <CardTitle className="font-heading text-2xl font-bold tracking-tight">
          Create your account
        </CardTitle>
        <CardDescription>
          Join ChatX for fast, private messaging and groups
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {formError && (
          <Alert
            variant="destructive"
            className="border-destructive/40 bg-destructive/5"
          >
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Could not create account</AlertTitle>
            <AlertDescription className="space-y-1.5">
              <p>{formError}</p>
              {emailAlreadyExists && (
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
                  <Link
                    to="/auth/login"
                    className="underline underline-offset-4 hover:text-destructive-foreground"
                  >
                    Sign in instead
                  </Link>
                  <Link
                    to="/auth/forgot-password"
                    className="underline underline-offset-4 hover:text-destructive-foreground"
                  >
                    Reset password
                  </Link>
                </p>
              )}
            </AlertDescription>
          </Alert>
        )}

        <form.AppForm>
          <form
            ref={formRef}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              form.handleSubmit();
            }}
            className="space-y-4"
          >
            <FieldGroup className="gap-3.5">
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

              <div className="space-y-1.5">
                <form.AppField
                  name="password"
                  children={(field) => (
                    <field.Input
                      label="Password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Create a password"
                      icon={LockKeyhole}
                    />
                  )}
                />

                <form.Subscribe selector={(s) => s.values.password}>
                  {(password) => <PasswordStrengthMeter password={password ?? ""} />}
                </form.Subscribe>
              </div>

              <div className="space-y-1.5">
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

                <form.Subscribe
                  selector={(s) => [s.values.password, s.values.confirmPassword]}
                >
                  {([password, confirmPassword]) => {
                    if (
                      !confirmPassword ||
                      !password ||
                      password.length < 8 ||
                      confirmPassword !== password
                    ) {
                      return null;
                    }
                    return (
                      <p className="flex items-center gap-1.5 px-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        Passwords match
                      </p>
                    );
                  }}
                </form.Subscribe>
              </div>
            </FieldGroup>

            <form.Subscribe selector={(s) => s.isSubmitting}>
              {(isSubmitting) => (
                <Button
                  type="submit"
                  size="lg"
                  className="h-10.5 w-full rounded-xl font-semibold shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
                  disabled={Boolean(isSubmitting)}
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
              )}
            </form.Subscribe>

            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              By creating an account, you agree to our{" "}
              <Link
                to="/terms"
                className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link
                to="/privacy"
                className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </form>
        </form.AppForm>
      </CardContent>

      <CardFooter className="border-t border-border/50 pt-4!">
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
