import { useCallback, useEffect, useRef, useState } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useSendMfaOtp, useVerifyMfaLogin } from "@/api/hooks/auth";
import { getAuthErrorMessage, useCooldown } from "@/lib/auth-feedback";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  LockKeyhole,
  Mail,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";

interface MfaVerificationProps {
  mfaToken: string;
  allowedMethods: ("totp" | "email")[];
  onSuccess: (accessToken: string) => void;
  onCancel: () => void;
  onAnnouncement?: (message: string) => void;
}

export function MfaVerification({
  mfaToken,
  allowedMethods,
  onSuccess,
  onCancel,
  onAnnouncement,
}: MfaVerificationProps) {
  const hasTotp = allowedMethods.includes("totp");
  const hasEmail = allowedMethods.includes("email");
  const singleMethod: "totp" | "email" | null =
    hasTotp && !hasEmail ? "totp" : hasEmail && !hasTotp ? "email" : null;

  const [selectedMethod, setSelectedMethod] = useState<"totp" | "email" | null>(
    () => singleMethod
  );
  const [mfaCode, setMfaCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [otpSentNotice, setOtpSentNotice] = useState<string | null>(null);

  const sendMfaOtpMutation = useSendMfaOtp();
  const verifyMfaLoginMutation = useVerifyMfaLogin();
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldown(60);

  // One-shot guard keyed on the current MFA token so email OTP is sent at most once
  // per login challenge automatically even when allowedMethods changes reference.
  const sentTokenRef = useRef<string | null>(null);
  const sendOtpMutateRef = useRef(sendMfaOtpMutation.mutateAsync);
  useEffect(() => {
    sendOtpMutateRef.current = sendMfaOtpMutation.mutateAsync;
  }, [sendMfaOtpMutation.mutateAsync]);

  const dispatchEmailOtp = useCallback(
    (token: string, { isManual }: { isManual: boolean }) => {
      if (!isManual && sentTokenRef.current === token) {
        return;
      }
      if (!isManual) {
        sentTokenRef.current = token;
      }

      void sendOtpMutateRef
        .current(token)
        .then(() => {
          setErrorMessage(null);
          const notice =
            "Verification code sent to your email. Valid for 10 minutes.";
          setOtpSentNotice(notice);
          startCooldown(60);
          onAnnouncement?.(notice);
        })
        .catch((err) => {
          const msg = getAuthErrorMessage(
            err,
            "Failed to send verification code. Please try again."
          );
          setErrorMessage(msg);
          onAnnouncement?.(msg);
        });
    },
    [onAnnouncement, startCooldown]
  );

  useEffect(() => {
    if (singleMethod === "email") {
      dispatchEmailOtp(mfaToken, { isManual: false });
    }
  }, [mfaToken, singleMethod, dispatchEmailOtp]);

  const handleSelectMethod = (method: "totp" | "email") => {
    setSelectedMethod(method);
    setMfaCode("");
    setErrorMessage(null);
    if (method === "email" && sentTokenRef.current !== mfaToken) {
      dispatchEmailOtp(mfaToken, { isManual: false });
    }
  };

  const handleVerifyMfaCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken || !selectedMethod || mfaCode.length !== 6) return;

    setErrorMessage(null);
    try {
      const result = await verifyMfaLoginMutation.mutateAsync({
        mfaToken,
        code: mfaCode,
        method: selectedMethod,
      });
      const { accessToken } = (result.data ?? {}) as { accessToken: string };
      onSuccess(accessToken);
      toast.success("Successfully signed in!");
    } catch (err) {
      const msg = getAuthErrorMessage(
        err,
        "Invalid or expired verification code."
      );
      setErrorMessage(msg);
      setMfaCode("");
      onAnnouncement?.(msg);
    }
  };

  return (
    <>
      <CardHeader className="space-y-1.5 pb-4 text-left">
        <div className="mb-1 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <LockKeyhole className="h-5 w-5" />
        </div>
        <CardTitle className="font-heading text-2xl font-bold tracking-tight">
          Two-factor verification
        </CardTitle>
        <CardDescription>
          {selectedMethod === "totp"
            ? "Enter the 6-digit code from your authenticator app."
            : selectedMethod === "email"
              ? "Enter the 6-digit verification code sent to your email."
              : "Choose how you want to verify this sign-in attempt."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {errorMessage && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Verification failed</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {selectedMethod === "email" && otpSentNotice && !errorMessage && (
          <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle>Code sent</AlertTitle>
            <AlertDescription className="text-emerald-900/85 dark:text-emerald-100/80">
              {otpSentNotice}
            </AlertDescription>
          </Alert>
        )}

        {selectedMethod === null ? (
          <div className="space-y-3">
            {hasTotp && (
              <button
                type="button"
                onClick={() => handleSelectMethod("totp")}
                className="flex w-full items-center gap-3.5 rounded-2xl border border-border/80 bg-background/70 p-4 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">Authenticator app</p>
                  <p className="text-xs text-muted-foreground">
                    Use a rotating 6-digit code from your authenticator app
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            )}

            {hasEmail && (
              <button
                type="button"
                onClick={() => handleSelectMethod("email")}
                className="flex w-full items-center gap-3.5 rounded-2xl border border-border/80 bg-background/70 p-4 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Mail className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">Email verification code</p>
                  <p className="text-xs text-muted-foreground">
                    Send a one-time 6-digit code to your inbox
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleVerifyMfaCode} className="space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="mfa-otp-input">6-digit code</Label>
                {selectedMethod === "email" && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => {
                      setErrorMessage(null);
                      dispatchEmailOtp(mfaToken, { isManual: true });
                    }}
                    disabled={sendMfaOtpMutation.isPending || isCoolingDown}
                    className="h-auto p-0 text-xs font-medium text-primary"
                  >
                    {sendMfaOtpMutation.isPending ? (
                      <>
                        <Spinner className="mr-1 h-3 w-3" /> Sending…
                      </>
                    ) : isCoolingDown ? (
                      `Resend in ${secondsLeft}s`
                    ) : (
                      <>
                        <RefreshCw className="mr-1 h-3 w-3" /> Resend code
                      </>
                    )}
                  </Button>
                )}
              </div>

              <div className="flex justify-center">
                <InputOTP
                  id="mfa-otp-input"
                  maxLength={6}
                  pattern={REGEXP_ONLY_DIGITS}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  value={mfaCode}
                  onChange={(value) => {
                    setMfaCode(value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  disabled={verifyMfaLoginMutation.isPending}
                  autoFocus
                >
                  <InputOTPGroup className="gap-2">
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <InputOTPSlot
                        key={index}
                        index={index}
                        className="size-11 rounded-xl border border-input bg-background/80 font-mono text-base font-semibold first:rounded-xl first:border last:rounded-xl sm:size-12"
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
              disabled={mfaCode.length !== 6 || verifyMfaLoginMutation.isPending}
            >
              {verifyMfaLoginMutation.isPending ? (
                <>
                  <Spinner className="h-4 w-4" /> Verifying…
                </>
              ) : (
                "Verify & sign in"
              )}
            </Button>
          </form>
        )}
      </CardContent>

      <CardFooter className="border-t border-border/50 pt-4">
        {selectedMethod !== null && !singleMethod ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSelectedMethod(null);
              setMfaCode("");
              setErrorMessage(null);
            }}
            className="w-full gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Choose another verification method
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            className="w-full gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Button>
        )}
      </CardFooter>
    </>
  );
}
export default MfaVerification;
