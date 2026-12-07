import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TwoFAVerifyCodeForm } from "./TwoFAVerifyCodeForm";

type TwoFATotpStepProps = {
  qrDataUrl: string | null;
  totpSecret: string | null;
  verifyCode: string;
  isPending: boolean;
  onCodeChange: (value: string) => void;
  onBack: () => void;
  onVerify: () => void;
};

export function TwoFATotpStep({
  qrDataUrl,
  totpSecret,
  verifyCode,
  isPending,
  onCodeChange,
  onBack,
  onVerify,
}: TwoFATotpStepProps) {
  return (
    <div className="space-y-4 py-2">
      <p className="text-xs leading-relaxed text-muted-foreground">
        Scan the QR code below with your authenticator app (Google Authenticator,
        Authy, etc.), then enter the 6-digit code to complete setup.
      </p>

      {qrDataUrl && (
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-xl border border-border bg-qr-surface p-3 shadow-sm">
            <img src={qrDataUrl} alt="2FA QR Code" className="h-40 w-40" />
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
                aria-label="Copy setup secret"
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

      <TwoFAVerifyCodeForm
        inputId="totp-code"
        label="Verification Code"
        code={verifyCode}
        isPending={isPending}
        onCodeChange={onCodeChange}
        onBack={onBack}
        onVerify={onVerify}
      />
    </div>
  );
}
