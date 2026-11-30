import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { loginSchema, type LoginSchemaType } from "@/schema/auth.schema";
import { useAppForm } from "@/components/form/hooks";
import { LockKeyhole, LogIn, Mail } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { FcGoogle } from "react-icons/fc";
import { FaGithub } from "react-icons/fa";
import { Spinner } from "@/components/ui/spinner";
import { useLogin } from "@/api/hooks/auth";
import { toast } from "sonner";
import { RESPONSE_CODE } from "@/types/api";

interface LoginFormProps {
  onSuccessMfaRequired: (data: {
    mfaToken: string;
    allowedMethods: ("totp" | "email")[];
  }) => void;
  onSuccessLogin: (accessToken: string) => void;
}

export function LoginForm({
  onSuccessMfaRequired,
  onSuccessLogin,
}: LoginFormProps) {
  const navigate = useNavigate();
  const { mutateAsync: loginAsync } = useLogin();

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
      await loginAsync(value, {
        onSuccess: (data) => {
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
        },
        onError: (err) => {
          const code = err.response?.data?.code;
          if (code === RESPONSE_CODE.EMAIL_NOT_VERIFIED) {
            toast.error("Email not verified", {
              description:
                "Please check your inbox and verify your email first.",
              action: {
                label: "Resend",
                onClick: () =>
                  navigate(`/auth/verify-email-pending?email=${value.email}`),
              },
            });
          } else {
            toast.error(err.response?.data?.message ?? "Login failed");
          }
        },
      });
    },
  });

  return (
    <>
      <CardHeader className="pb-4 text-center">
        <CardTitle className="text-xl font-semibold">Welcome back</CardTitle>
        <CardDescription>Sign in to your account</CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <form.AppForm>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              form.handleSubmit();
            }}
            className="space-y-5"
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
              <div className="space-y-2">
                <form.AppField
                  name="password"
                  children={(field) => (
                    <field.Input
                      label="Password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="••••••••"
                      icon={LockKeyhole}
                    />
                  )}
                />
                <div className="flex justify-end">
                  <Link to="/auth/forgot-password">
                    <Button
                      variant="link"
                      type="button"
                      className="h-auto p-0 text-xs text-muted-foreground hover:text-primary"
                    >
                      Forgot password?
                    </Button>
                  </Link>
                </div>
              </div>

              <form.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting]}>
                {([canSubmit, isSubmitting]) => (
                  <Button
                    size="lg"
                    className="w-full shadow-md shadow-primary/20"
                    disabled={!canSubmit || isSubmitting}
                  >
                    {isSubmitting ? (
                      <Spinner />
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

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border/60" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-card px-3 text-muted-foreground">
              or continue with
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" type="button" className="gap-2">
            <FcGoogle className="h-4 w-4" /> Google
          </Button>
          <Button variant="outline" type="button" className="gap-2">
            <FaGithub className="h-4 w-4" /> GitHub
          </Button>
        </div>
      </CardContent>

      <CardFooter>
        <p className="w-full text-center text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link to="/auth/register">
            <Button
              variant="link"
              className="h-auto p-0 text-sm font-medium text-primary"
            >
              Create account
            </Button>
          </Link>
        </p>
      </CardFooter>
    </>
  );
}
export default LoginForm;
