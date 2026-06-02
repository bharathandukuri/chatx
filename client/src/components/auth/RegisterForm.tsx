import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { registerSchema, type RegisterSchemaType } from "@/schema/auth.schema";
import { useAppForm } from "@/components/form/hooks";
import { LockKeyhole, Mail, User, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { FcGoogle } from "react-icons/fc";
import { FaGithub } from "react-icons/fa";
import { Spinner } from "@/components/ui/spinner";
import { useRegister } from "@/api/hooks/auth";
import { toast } from "sonner";

interface RegisterFormProps {
  onSuccess: (email: string) => void;
}

export function RegisterForm({ onSuccess }: RegisterFormProps) {
  const { mutateAsync: registerAsync } = useRegister();

  const form = useAppForm({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    } satisfies RegisterSchemaType,

    validators: {
      onSubmit: registerSchema,
      onBlur: registerSchema,
    },

    onSubmit: async ({ value }) => {
      await registerAsync(value, {
        onSuccess: (data) => {
          toast.success(data.message ?? "Registration successful!");
          onSuccess(value.email);
        },
        onError: (err) => {
          toast.error(err.response?.data?.message ?? "Registration failed");
        },
      });
    },
  });

  return (
    <>
      <CardHeader className="pb-4 text-center">
        <CardTitle className="text-xl font-semibold">Create your account</CardTitle>
        <CardDescription>Join ChatX and start connecting</CardDescription>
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
                name="name"
                children={(field) => <field.Input label="Full Name" icon={User} placeholder="Your name" />}
              />
              <form.AppField
                name="email"
                children={(field) => <field.Input label="Email" icon={Mail} placeholder="you@example.com" />}
              />
              <form.AppField
                name="password"
                children={(field) => (
                  <field.Input label="Password" type="password" placeholder="••••••••" icon={LockKeyhole} />
                )}
              />
              <form.AppField
                name="confirmPassword"
                children={(field) => (
                  <field.Input label="Confirm Password" type="password" placeholder="••••••••" icon={LockKeyhole} />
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
                      <UserPlus className="h-4 w-4" /> Create Account
                    </>
                  )}
                </Button>
              )}
            </form.Subscribe>
          </form>
        </form.AppForm>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border/60" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-card px-3 text-muted-foreground">or continue with</span>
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
          Already have an account?{" "}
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
export default RegisterForm;
