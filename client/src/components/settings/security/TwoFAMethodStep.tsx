import { Mail, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export type TwoFAMethod = "totp" | "email";

type TwoFAMethodStepProps = {
  method: TwoFAMethod;
  isPending: boolean;
  onSelectMethod: (method: TwoFAMethod) => void;
  onCancel: () => void;
  onContinue: () => void;
};

const METHOD_OPTIONS: Array<{
  id: TwoFAMethod;
  title: string;
  subtitle: string;
  Icon: typeof Smartphone;
}> = [
  {
    id: "totp",
    title: "Authenticator App",
    subtitle: "Google Authenticator, Authy",
    Icon: Smartphone,
  },
  {
    id: "email",
    title: "Email OTP",
    subtitle: "Code sent to your email",
    Icon: Mail,
  },
];

export function TwoFAMethodStep({
  method,
  isPending,
  onSelectMethod,
  onCancel,
  onContinue,
}: TwoFAMethodStepProps) {
  return (
    <div className="space-y-4 py-2">
      <p className="text-sm text-muted-foreground">Choose a 2FA method:</p>

      <div className="grid grid-cols-2 gap-3">
        {METHOD_OPTIONS.map(({ id, title, subtitle, Icon }) => {
          const active = method === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectMethod(id)}
              className={cn(
                "flex flex-col items-center gap-3 rounded-xl border p-4 text-sm transition-all",
                active
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border/50 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-xl",
                  active ? "bg-primary text-primary-foreground" : "bg-muted"
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="text-center">
                <p className="text-xs font-semibold">{title}</p>
                <p className="mt-0.5 text-[10px] opacity-70">{subtitle}</p>
              </div>
            </button>
          );
        })}
      </div>

      <DialogFooter className="gap-2 pt-2 sm:gap-0">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onContinue} disabled={isPending}>
          {isPending ? (
            <>
              <Spinner className="mr-2" /> Setting up...
            </>
          ) : (
            "Continue"
          )}
        </Button>
      </DialogFooter>
    </div>
  );
}
