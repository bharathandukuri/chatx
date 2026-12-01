import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useSetup2FA, useVerify2FA } from "@/api/hooks/user";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { showApiError } from "@/lib/api-error";
import { TwoFAEmailStep } from "./TwoFAEmailStep";
import { TwoFAMethodStep, type TwoFAMethod } from "./TwoFAMethodStep";
import { TwoFATotpStep } from "./TwoFATotpStep";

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
  const [twoFAMethod, setTwoFAMethod] = useState<TwoFAMethod>("totp");
  const [twoFAStep, setTwoFAStep] = useState<"method" | "verify">("method");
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
      showApiError(err, "Failed to initiate 2FA setup");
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
      showApiError(err, "Invalid code, please try again");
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
          <TwoFAMethodStep
            method={twoFAMethod}
            isPending={setup2FAMutation.isPending}
            onSelectMethod={setTwoFAMethod}
            onCancel={handleClose}
            onContinue={handleStart2FASetup}
          />
        )}

        {twoFAStep === "verify" && twoFAMethod === "totp" && (
          <TwoFATotpStep
            qrDataUrl={qrDataUrl}
            totpSecret={totpSecret}
            verifyCode={verifyCode}
            isPending={verify2FAMutation.isPending}
            onCodeChange={setVerifyCode}
            onBack={() => setTwoFAStep("method")}
            onVerify={handleVerify2FA}
          />
        )}

        {twoFAStep === "verify" && twoFAMethod === "email" && (
          <TwoFAEmailStep
            currentUserEmail={currentUserEmail}
            verifyCode={verifyCode}
            isPending={verify2FAMutation.isPending}
            onCodeChange={setVerifyCode}
            onBack={() => setTwoFAStep("method")}
            onVerify={handleVerify2FA}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export default TwoFASetupDialog;
