import { Button } from "@/components/ui/button";
import { KeyRound, ChevronRight } from "lucide-react";

interface PasswordSectionProps {
  onOpenPasswordDialog: () => void;
}

export function PasswordSection({
  onOpenPasswordDialog,
}: PasswordSectionProps) {
  return (
    <div>
      <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Security
      </h2>
      <div className="divide-y divide-border/50 rounded-xl border border-border/50 bg-card shadow-xs">
        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <KeyRound className="h-4.5 w-4.5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">Password</p>
              <p className="text-xs text-muted-foreground">
                Change your account password
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 gap-1.5"
            onClick={onOpenPasswordDialog}
          >
            Change <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
export default PasswordSection;
