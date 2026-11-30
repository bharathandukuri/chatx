import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { useResendVerification, useVerifyEmail } from "@/api/hooks/auth";
import { getAuthErrorMessage, useCooldown } from "@/lib/auth-feedback";
import { RESPONSE_CODE } from "@/types/api";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Mail,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const triggeredTokenRef = useRef<string | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  const [resendEmail, setResendEmail] = useState("");
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSent, setResendSent] = useState(false);
  const [announcement, setAnnouncement] = useState<string | null>(null);

  const {
    mutate: verifyEmail,
    isSuccess,
    isError,
    error,
    data,
  } = useVerifyEmail();
  const { mutateAsync: resendAsync, isPending: isResending } =
    useResendVerification();
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldown(60);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!token || triggeredTokenRef.current === token) return;
    triggeredTokenRef.current = token;
    verifyEmail(token, {
      onSuccess: (res) => {
        setAnnouncement(
          res.data?.alreadyVerified
            ? "Your email is already verified."
            : "Your email has been verified."
        );
      },
      onError: (err) => {
        setAnnouncement(
          err.response?.data?.message ?? "Email verification failed."
        );
      },
    });
  }, [token, verifyEmail]);

  const errorCode = error?.response?.data?.code;
  const isExpiredToken = errorCode === RESPONSE_CODE.VERIFICATION_TOKEN_EXPIRED;
  const isAlreadyVerified = Boolean(data?.data?.alreadyVerified);
  const isVerifying = Boolean(token) && !isSuccess && !isError;

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isResending || isCoolingDown) return;

    const target = resendEmail.trim();
    if (!target) {
      const msg = "Please enter your email address.";
      setResendError(msg);
      setAnnouncement(msg);
      return;
    }

    setResendError(null);
    setResendSent(false);

    try {
      await resendAsync(target);
      setResendSent(true);
      startCooldown(60);
      setAnnouncement(
        "If an unverified account exists for that email, a fresh link has been sent. Redirecting to sign in."
      );
      redirectTimerRef.current = window.setTimeout(() => {
        navigate("/auth/login", { replace: true });
      }, 2000);
    } catch (err) {
      const msg = getAuthErrorMessage(
        err,
        "Could not send verification link. Please try again."
      );
      setResendError(msg);
      setAnnouncement(msg);
    }
  };

  return (
    <AuthLayoutShell announcement={announcement}>
      <CardHeader className="space-y-2 pb-4 text-left">
        {isVerifying && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Spinner className="h-5 w-5" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Verifying your email…
            </CardTitle>
            <CardDescription>
              Confirming your verification link. This takes just a moment.
            </CardDescription>
          </>
        )}

        {token && isSuccess && !isAlreadyVerified && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Email verified
            </CardTitle>
            <CardDescription>
              Your email address is confirmed. You can now sign in to ChatX.
            </CardDescription>
          </>
        )}

        {token && isSuccess && isAlreadyVerified && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Already verified
            </CardTitle>
            <CardDescription>
              Your email address was already confirmed. Sign in whenever you&apos;re ready.
            </CardDescription>
          </>
        )}

        {token && isError && isExpiredToken && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Clock className="h-6 w-6" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Verification link expired
            </CardTitle>
            <CardDescription>
              This link is past its expiration time. Request a new verification email below.
            </CardDescription>
          </>
        )}

        {(!token || (isError && !isExpiredToken)) && (
          <>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
              <XCircle className="h-6 w-6" />
            </div>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Invalid verification link
            </CardTitle>
            <CardDescription>
              {!token
                ? "This verification link is missing its token parameter."
                : error?.response?.data?.message ??
                  "This verification link is invalid or has already been replaced by a newer email."}
            </CardDescription>
          </>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {isSuccess && (
          <Button
            type="button"
            size="lg"
            className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            onClick={() => navigate("/auth/login", { replace: true })}
          >
            Continue to sign in
          </Button>
        )}

        {token && isError && isExpiredToken && (
          <div className="space-y-4">
            {resendError && (
              <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Could not resend link</AlertTitle>
                <AlertDescription>{resendError}</AlertDescription>
              </Alert>
            )}

            {resendSent && (
              <Alert className="border-emerald-500/35 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <AlertTitle>Verification requested</AlertTitle>
                <AlertDescription className="text-emerald-900/85 dark:text-emerald-100/80">
                  If an unverified account exists for that email, a fresh link has been sent. Returning you to sign in…
                </AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleResend} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="expired-resend-email">Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="expired-resend-email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={resendEmail}
                    onChange={(e) => {
                      setResendEmail(e.target.value);
                      if (resendError) setResendError(null);
                    }}
                    disabled={isResending}
                    className="h-10 rounded-xl pl-9"
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={isResending || isCoolingDown}
                className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                {isResending ? (
                  <>
                    <Spinner className="h-4 w-4" /> Sending link…
                  </>
                ) : isCoolingDown ? (
                  `Resend available in ${secondsLeft}s`
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" /> Send new verification link
                  </>
                )}
              </Button>
            </form>
          </div>
        )}
      </CardContent>

      {(!token || isError) && (
        <CardFooter className="border-t border-border/50 pt-4">
          <Link
            to="/auth/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Link>
        </CardFooter>
      )}
    </AuthLayoutShell>
  );
}
