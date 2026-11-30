import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { useVerifyEmailChange } from "@/api/hooks/auth";
import useAuth from "@/context/auth.context";
import { getAuthErrorMessage } from "@/lib/auth-feedback";
import { RESPONSE_CODE } from "@/types/api";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";

export default function VerifyEmailChangePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { isLoading, isSuccess, isError, error } = useVerifyEmailChange(token);
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (isSuccess && isAuthenticated) {
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    }
  }, [isSuccess, isAuthenticated, queryClient]);

  const errorCode = error?.response?.data?.code;
  const isExpiredToken = errorCode === RESPONSE_CODE.VERIFICATION_TOKEN_EXPIRED;
  const errorText = isError
    ? getAuthErrorMessage(
        error,
        "The confirmation link may have expired or already been used."
      )
    : null;

  const announcement = !token
    ? "Invalid email confirmation link."
    : isSuccess
      ? "Email address updated successfully."
      : errorText;

  return (
    <AuthLayoutShell announcement={announcement}>
      <CardHeader className="space-y-2 pb-4 text-left">
        {!token && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
              <XCircle className="h-6 w-6" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Invalid confirmation link
            </CardTitle>
            <CardDescription>
              This email change confirmation link is missing a required token.
            </CardDescription>
          </>
        )}

        {token && isLoading && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Spinner className="h-5 w-5" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Updating your email…
            </CardTitle>
            <CardDescription>
              Confirming your new email address. Please wait a moment.
            </CardDescription>
          </>
        )}

        {token && isSuccess && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Email address updated
            </CardTitle>
            <CardDescription>
              Your new email address is confirmed and active on your ChatX account.
            </CardDescription>
          </>
        )}

        {token && isError && isExpiredToken && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Clock className="h-6 w-6" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Confirmation link expired
            </CardTitle>
            <CardDescription>
              This email change link has expired. Request a new email change from Account Settings.
            </CardDescription>
          </>
        )}

        {token && isError && !isExpiredToken && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
              <XCircle className="h-6 w-6" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Confirmation failed
            </CardTitle>
            <CardDescription>
              We couldn&apos;t complete this email update.
            </CardDescription>
          </>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {token && isError && errorText && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Unable to update email</AlertTitle>
            <AlertDescription>{errorText}</AlertDescription>
          </Alert>
        )}

        {isSuccess && (
          <Button
            type="button"
            size="lg"
            className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            onClick={() =>
              navigate(isAuthenticated ? "/settings/account" : "/auth/login", {
                replace: true,
              })
            }
          >
            {isAuthenticated ? "Go to account settings" : "Continue to sign in"}
          </Button>
        )}
      </CardContent>

      {(!token || isError) && (
        <CardFooter className="border-t border-border/50 pt-4">
          <Link
            to={isAuthenticated ? "/settings/account" : "/auth/login"}
            className="inline-flex w-full items-center justify-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ArrowLeft className="h-4 w-4" />
            {isAuthenticated ? "Back to account settings" : "Back to sign in"}
          </Link>
        </CardFooter>
      )}
    </AuthLayoutShell>
  );
}
