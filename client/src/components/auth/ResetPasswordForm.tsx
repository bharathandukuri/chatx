import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import {
  resetPasswordSchema,
  type ResetPasswordSchemaType,
} from "@/schema/auth.schema";
import { useAppForm } from "@/components/form/hooks";
import { LockKeyhole, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { Spinner } from "@/components/ui/spinner";
import { useResetPassword } from "@/api/hooks/auth";
import { toast } from "sonner";

interface ResetPasswordFormProps {
  token: string;
  onSuccess: () => void;
}

export function ResetPasswordForm({ token, onSuccess }: ResetPasswordFormProps) {
  const { mutateAsync: resetPasswordAsync } = useResetPassword();

  const form = useAppForm({
    defaultValues: {
      token,
      password: "",
      confirmPassword: "",
    } satisfies ResetPasswordSchemaType,
    validators: { onSubmit: resetPasswordSchema, onBlur: resetPasswordSchema },
    onSubmit: async ({ value }) => {
      await resetPasswordAsync(value, {
        onSuccess: (data) => {
          toast.success(data.message ?? "Password reset successful!");
          onSuccess();
        },
        onError: (error) => {
          toast.error(error.response?.data?.message ?? "Failed to reset password");
        },
      });
    },
  });

  return (
    <>
      <CardHeader className="pb-4 text-center">
        <CardTitle className="text-xl font-semibold">Reset your password</CardTitle>
        <CardDescription>Choose a new strong password</CardDescription>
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
                name="password"
                children={(field) => (
                  <field.Input label="New Password" type="password" placeholder="••••••••" icon={LockKeyhole} />
                )}
              />
              <form.AppField
                name="confirmPassword"
                children={(field) => (
                  <field.Input label="Confirm New Password" type="password" placeholder="••••••••" icon={LockKeyhole} />
                )}
              />
            </FieldGroup>
            <form.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting]}>
              {([canSubmit, isSubmitting]) => (
                <Button size="lg" className="w-full shadow-md shadow-primary/20" disabled={!canSubmit || isSubmitting}>
                  {isSubmitting ? (
                    <Spinner />
                  ) : (
                    <>
                      <RotateCcw className="h-4 w-4" /> Reset Password
                    </>
                  )}
                </Button>
              )}
            </form.Subscribe>
          </form>
        </form.AppForm>
      </CardContent>

      <CardFooter>
        <p className="w-full text-center text-sm text-muted-foreground">
          Remember your password?{" "}
          <Link to="/auth/login">
            <Button variant="link" className="h-auto p-0 text-sm font-medium text-primary">
              Sign in
            </Button>
          </Link>
        </p>
      </CardFooter>
    </>
  );
}
export default ResetPasswordForm;
