import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

type TwoFAVerifyCodeFormProps = {
  inputId: string;
  label: string;
  code: string;
  isPending: boolean;
  onCodeChange: (value: string) => void;
  onBack: () => void;
  onVerify: () => void;
};

export function TwoFAVerifyCodeForm({
  inputId,
  label,
  code,
  isPending,
  onCodeChange,
  onBack,
  onVerify,
}: TwoFAVerifyCodeFormProps) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={inputId}>{label}</Label>
        <Input
          id={inputId}
          type="text"
          maxLength={6}
          placeholder="123456"
          className="text-center font-mono text-lg font-bold tracking-widest"
          value={code}
          onChange={(e) => onCodeChange(e.target.value.replace(/\D/g, ""))}
        />
      </div>

      <DialogFooter className="gap-2 sm:gap-0">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onVerify} disabled={isPending || code.length !== 6}>
          {isPending ? (
            <>
              <Spinner className="mr-2" /> Verifying...
            </>
          ) : (
            "Verify & Enable"
          )}
        </Button>
      </DialogFooter>
    </>
  );
}
