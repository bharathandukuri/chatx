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
  forgotPasswordSchema,
  type ForgotPasswordSchemaType,
} from "@/schema/auth.schema";
import { useAppForm } from "@/components/form/hooks";
import { Mail, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { Spinner } from "@/components/ui/spinner";
import { useForgotPassword } from "@/api/hooks/auth";
import { toast } from "sonner";

interface ForgotPasswordFormProps {
  onSuccess: () => void;
}

export function ForgotPasswordForm({ onSuccess }: ForgotPasswordFormProps) {
  const { mutateAsync: forgotPasswordAsync } = useForgotPassword();

  const form = useAppForm({
    defaultValues: { email: "" } satisfies ForgotPasswordSchemaType,
    validators: {
      onSubmit: forgotPasswordSchema,
      onBlur: forgotPasswordSchema,
    },
    onSubmit: async ({ value }) => {
      await forgotPasswordAsync(value, {
        onSuccess: (data) => {
          toast.success(data.message ?? "Reset link sent! Check your inbox.");
          onSuccess();
        },
        onError: (error) => {
          toast.error(error.response?.data?.message ?? "Failed to send reset link");
        },
      });
    },
  });

  return (
    <>
      <CardHeader className="pb-4 text-center">
        <CardTitle className="text-xl font-semibold">Forgot your password?</CardTitle>
        <CardDescription>We&apos;ll send a reset link to your email</CardDescription>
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
                children={(field) => <field.Input label="Email" icon={Mail} placeholder="you@example.com" />}
              />
            </FieldGroup>
            <form.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting]}>
              {([canSubmit, isSubmitting]) => (
                <Button size="lg" className="w-full shadow-md shadow-primary/20" disabled={!canSubmit || isSubmitting}>
                  {isSubmitting ? (
                    <Spinner />
                  ) : (
                    <>
                      <Send className="h-4 w-4" /> Send Reset Link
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
export default ForgotPasswordForm;
