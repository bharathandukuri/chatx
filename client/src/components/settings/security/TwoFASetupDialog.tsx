import { useState } from "react";
import { useSetup2FA, useVerify2FA } from "@/api/hooks/user";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Smartphone, Mail, ShieldCheck, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { AxiosError } from "axios";

interface TwoFASetupDialogProps {
  open: boolean;
  onClose: () => void;
  currentUserEmail?: string;
}

export function TwoFASetupDialog({
  open,
  onClose,
  currentUserEmail,
}: TwoFASetupDialogProps) {
  const [twoFAMethod, setTwoFAMethod] = useState<"totp" | "email">("totp");
  const [twoFAStep, setTwoFAStep] = useState<"method" | "setup" | "verify">(
    "method"
  );
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState("");

  const setup2FAMutation = useSetup2FA();
  const verify2FAMutation = useVerify2FA();

  const handleClose = () => {
    setTwoFAStep("method");
    setQrDataUrl(null);
    setTotpSecret(null);
    setVerifyCode("");
    onClose();
  };

  const handleStart2FASetup = async () => {
    try {
      const result = await setup2FAMutation.mutateAsync(twoFAMethod);
      if (twoFAMethod === "totp") {
        setQrDataUrl(result.data?.qrDataUrl ?? null);
        setTotpSecret(result.data?.secret ?? null);
      } else {
        toast.success(result.data?.message || "OTP sent to your email");
      }
      setTwoFAStep("verify");
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(
          err?.response?.data?.message || "Failed to initiate 2FA setup"
        );
      }
      console.error(err);
    }
  };

  const handleVerify2FA = async () => {
    if (!verifyCode) {
      toast.error("Please enter the code");
      return;
    }
    try {
      await verify2FAMutation.mutateAsync({
        code: verifyCode,
        method: twoFAMethod,
      });
      toast.success("Two-Factor Authentication enabled!");
      handleClose();
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(
          err?.response?.data?.message || "Invalid code, please try again"
        );
      }
      console.error(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Enable Two-Factor Authentication
          </DialogTitle>
          <DialogDescription>
            Add an extra layer of security to your account.
          </DialogDescription>
        </DialogHeader>

        {twoFAStep === "method" && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Choose a 2FA method:
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setTwoFAMethod("totp")}
                className={cn(
                  "flex flex-col items-center gap-3 rounded-xl border p-4 text-sm transition-all",
                  twoFAMethod === "totp"
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border/50 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
              >
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    twoFAMethod === "totp"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  )}
                >
                  <Smartphone className="h-5 w-5" />
                </div>
                <div className="text-center">
                  <p className="text-xs font-semibold">Authenticator App</p>
                  <p className="mt-0.5 text-[10px] opacity-70">
                    Google Authenticator, Authy
                  </p>
                </div>
              </button>

              <button
                onClick={() => setTwoFAMethod("email")}
                className={cn(
                  "flex flex-col items-center gap-3 rounded-xl border p-4 text-sm transition-all",
                  twoFAMethod === "email"
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border/50 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
              >
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    twoFAMethod === "email"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  )}
                >
                  <Mail className="h-5 w-5" />
                </div>
                <div className="text-center">
                  <p className="text-xs font-semibold">Email OTP</p>
                  <p className="mt-0.5 text-[10px] opacity-70">
                    Code sent to your email
                  </p>
                </div>
              </button>
            </div>

            <DialogFooter className="gap-2 pt-2 sm:gap-0">
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                onClick={handleStart2FASetup}
                disabled={setup2FAMutation.isPending}
              >
                {setup2FAMutation.isPending ? (
                  <>
                    <Spinner className="mr-2" /> Setting up...
                  </>
                ) : (
                  "Continue"
                )}
              </Button>
            </DialogFooter>
          </div>
        )}

        {twoFAStep === "verify" && twoFAMethod === "totp" && (
          <div className="space-y-4 py-2">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Scan the QR code below with your authenticator app (Google
              Authenticator, Authy, etc.), then enter the 6-digit code to
              complete setup.
            </p>

            {qrDataUrl && (
              <div className="flex flex-col items-center gap-3">
                <div className="rounded-xl border bg-white p-3 shadow-sm">
                  <img
                    src={qrDataUrl}
                    alt="2FA QR Code"
                    className="h-40 w-40"
                  />
                </div>
                {totpSecret && (
                  <div className="flex items-center gap-2">
                    <code className="rounded-md border border-border/60 bg-muted px-2 py-1 font-mono text-xs font-bold tracking-wider">
                      {totpSecret}
                    </code>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        void navigator.clipboard.writeText(totpSecret);
                        toast.success("Secret copied!");
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="totp-code">Verification Code</Label>
              <Input
                id="totp-code"
                type="text"
                maxLength={6}
                placeholder="123456"
                className="text-center font-mono text-lg font-bold tracking-widest"
                value={verifyCode}
                onChange={(e) =>
                  setVerifyCode(e.target.value.replace(/\D/g, ""))
                }
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setTwoFAStep("method")}>
                Back
              </Button>
              <Button
                onClick={handleVerify2FA}
                disabled={
                  verify2FAMutation.isPending || verifyCode.length !== 6
                }
              >
                {verify2FAMutation.isPending ? (
                  <>
                    <Spinner className="mr-2" /> Verifying...
                  </>
                ) : (
                  "Verify & Enable"
                )}
              </Button>
            </DialogFooter>
          </div>
        )}

        {twoFAStep === "verify" && twoFAMethod === "email" && (
          <div className="space-y-4 py-2">
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm">
              <p className="flex items-center gap-2 font-medium text-primary">
                <Mail className="h-4 w-4" /> OTP sent to your email
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Check your inbox at{" "}
                <span className="font-semibold text-foreground">
                  {currentUserEmail}
                </span>
                . The code expires in 10 minutes.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email-otp">Enter OTP</Label>
              <Input
                id="email-otp"
                type="text"
                maxLength={6}
                placeholder="123456"
                className="text-center font-mono text-lg font-bold tracking-widest"
                value={verifyCode}
                onChange={(e) =>
                  setVerifyCode(e.target.value.replace(/\D/g, ""))
                }
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setTwoFAStep("method")}>
                Back
              </Button>
              <Button
                onClick={handleVerify2FA}
                disabled={verify2FAMutation.isPending || verifyCode.length < 6}
              >
                {verify2FAMutation.isPending ? (
                  <>
                    <Spinner className="mr-2" /> Verifying...
                  </>
                ) : (
                  "Verify & Enable"
                )}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
export default TwoFASetupDialog;
