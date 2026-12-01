import { Check } from "lucide-react";
import { evaluatePasswordStrength } from "@/lib/auth-feedback";
import { cn } from "@/lib/utils";

interface PasswordStrengthMeterProps {
  password: string;
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const { score, label, barClassName, requirements } =
    evaluatePasswordStrength(password);

  if (password.length === 0) {
    return (
      <p className="px-0.5 text-xs text-muted-foreground">
        Use at least 8 characters with letters, numbers, or symbols.
      </p>
    );
  }

  return (
    <div className="space-y-2 pt-0.5">
      <div className="flex items-center gap-2.5">
        <div
          className="grid flex-1 grid-cols-4 gap-1.5"
          role="progressbar"
          aria-valuenow={score}
          aria-valuemin={0}
          aria-valuemax={4}
          aria-label={`Password strength: ${label}`}
        >
          {[1, 2, 3, 4].map((segment) => (
            <span
              key={segment}
              className={cn(
                "h-1.5 rounded-full transition-colors motion-reduce:transition-none",
                score >= segment ? barClassName : "bg-muted"
              )}
            />
          ))}
        </div>

        <span
          className={cn(
            "shrink-0 text-[11px] font-semibold",
            score <= 1 && "text-destructive",
            score === 2 && "text-amber-700 dark:text-amber-300",
            score === 3 && "text-sky-700 dark:text-sky-300",
            score === 4 && "text-teal-700 dark:text-teal-300"
          )}
        >
          {label}
        </span>
      </div>

      <ul className="flex flex-wrap gap-1.5">
        {requirements.map((req) => (
          <li
            key={req.id}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] whitespace-nowrap transition-colors motion-reduce:transition-none",
              req.met
                ? "border-teal-600/35 bg-teal-500/10 font-medium text-teal-800 dark:border-teal-400/30 dark:text-teal-300"
                : "border-border/60 bg-muted/40 text-muted-foreground"
            )}
          >
            {req.met && <Check className="h-3 w-3 shrink-0" />}
            <span>{req.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default PasswordStrengthMeter;
