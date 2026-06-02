import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LockKeyhole, Mail, Smartphone, ArrowLeft } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { useSendMfaOtp, useVerifyMfaLogin } from "@/api/hooks/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

interface MfaVerificationProps {
  mfaToken: string;
  allowedMethods: ("totp" | "email")[];
  onSuccess: (accessToken: string) => void;
  onCancel: () => void;
}

export function MfaVerification({
  mfaToken,
  allowedMethods,
  onSuccess,
  onCancel,
}: MfaVerificationProps) {
  const [selectedMfaMethod, setSelectedMfaMethod] = useState<"totp" | "email" | null>(null);
  const [mfaCode, setMfaCode] = useState("");

  const sendMfaOtpMutation = useSendMfaOtp();
  const verifyMfaLoginMutation = useVerifyMfaLogin();

  // If there's only 1 method, auto-select it
  useEffect(() => {
    if (allowedMethods.length === 1) {
      const method = allowedMethods[0];
      setSelectedMfaMethod(method);
      if (method === "email") {
        void handleSendEmailOtp(mfaToken);
      }
    } else {
      setSelectedMfaMethod(null);
    }
  }, [allowedMethods, mfaToken]);

  const handleSendEmailOtp = async (token: string) => {
    try {
      await sendMfaOtpMutation.mutateAsync(token);
      toast.success("Verification code sent to your email!");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to send verification code");
    }
  };

  const handleSelectMethod = async (method: "totp" | "email") => {
    setSelectedMfaMethod(method);
    if (method === "email" && mfaToken) {
      await handleSendEmailOtp(mfaToken);
    }
  };

  const handleVerifyMfaCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken || !selectedMfaMethod || !mfaCode) return;
    try {
      const result = await verifyMfaLoginMutation.mutateAsync({
        mfaToken,
        code: mfaCode,
        method: selectedMfaMethod,
      });
      const { accessToken } = (result.data ?? {}) as { accessToken: string };
      onSuccess(accessToken);
      toast.success("Successfully logged in!");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Invalid verification code");
    }
  };

  return (
    <>
      <CardHeader className="pb-4 text-center">
        <CardTitle className="text-xl font-semibold flex items-center justify-center gap-2">
          <LockKeyhole className="h-5 w-5 text-primary" />
          2FA Verification
        </CardTitle>
        <CardDescription>
          {selectedMfaMethod
            ? `Enter the code for your ${selectedMfaMethod === "totp" ? "authenticator app" : "email OTP"}`
            : "Choose a verification method to continue"}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {selectedMfaMethod === null ? (
          <div className="space-y-4">
            <p className="text-sm text-center text-muted-foreground">
              Select which method you want to use to verify your identity:
            </p>
            <div className="grid grid-cols-2 gap-3">
              {allowedMethods.includes("totp") && (
                <Button
                  variant="outline"
                  type="button"
                  className="flex flex-col h-24 gap-2 items-center justify-center border-border/50 hover:border-primary hover:bg-primary/5"
                  onClick={() => handleSelectMethod("totp")}
                >
                  <Smartphone className="h-6 w-6 text-primary" />
                  <span className="text-xs font-semibold">Authenticator App</span>
                </Button>
              )}
              {allowedMethods.includes("email") && (
                <Button
                  variant="outline"
                  type="button"
                  className="flex flex-col h-24 gap-2 items-center justify-center border-border/50 hover:border-primary hover:bg-primary/5"
                  onClick={() => handleSelectMethod("email")}
                >
                  <Mail className="h-6 w-6 text-primary" />
                  <span className="text-xs font-semibold">Email Code</span>
                </Button>
              )}
            </div>

            <Button variant="ghost" onClick={onCancel} className="w-full gap-2">
              <ArrowLeft className="h-4 w-4" /> Back to Login
            </Button>
          </div>
        ) : (
          <form onSubmit={handleVerifyMfaCode} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="mfa-code">Verification Code</Label>
                {selectedMfaMethod === "email" && (
                  <Button
                    variant="link"
                    type="button"
                    onClick={() => handleSendEmailOtp(mfaToken)}
                    disabled={sendMfaOtpMutation.isPending}
                    className="h-auto p-0 text-xs text-primary font-medium"
                  >
                    {sendMfaOtpMutation.isPending ? "Sending..." : "Resend OTP"}
                  </Button>
                )}
              </div>
              <Input
                id="mfa-code"
                type="text"
                maxLength={6}
                placeholder="123456"
                className="text-center tracking-widest font-mono text-lg font-bold"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                disabled={verifyMfaLoginMutation.isPending}
                autoFocus
              />
            </div>

            <Button
              size="lg"
              className="w-full shadow-md shadow-primary/20"
              disabled={mfaCode.length !== 6 || verifyMfaLoginMutation.isPending}
            >
              {verifyMfaLoginMutation.isPending ? <Spinner /> : "Verify Code"}
            </Button>

            {allowedMethods.length > 1 && (
              <Button
                variant="ghost"
                type="button"
                className="w-full gap-2"
                onClick={() => setSelectedMfaMethod(null)}
              >
                <ArrowLeft className="h-4 w-4" /> Use different method
              </Button>
            )}

            {allowedMethods.length === 1 && (
              <Button variant="ghost" type="button" className="w-full gap-2" onClick={onCancel}>
                <ArrowLeft className="h-4 w-4" /> Back to Login
              </Button>
            )}
          </form>
        )}
      </CardContent>
    </>
  );
}
export default MfaVerification;
