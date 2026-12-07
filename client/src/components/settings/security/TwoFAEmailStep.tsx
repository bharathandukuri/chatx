import { Mail } from "lucide-react";
import { TwoFAVerifyCodeForm } from "./TwoFAVerifyCodeForm";

type TwoFAEmailStepProps = {
  currentUserEmail?: string;
  verifyCode: string;
  isPending: boolean;
  onCodeChange: (value: string) => void;
  onBack: () => void;
  onVerify: () => void;
};

export function TwoFAEmailStep({
  currentUserEmail,
  verifyCode,
  isPending,
  onCodeChange,
  onBack,
  onVerify,
}: TwoFAEmailStepProps) {
  return (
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

      <TwoFAVerifyCodeForm
        inputId="email-otp"
        label="Enter OTP"
        code={verifyCode}
        isPending={isPending}
        onCodeChange={onCodeChange}
        onBack={onBack}
        onVerify={onVerify}
      />
    </div>
  );
}
