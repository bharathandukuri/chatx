import { CheckCircle2, Circle } from "lucide-react";
import { evaluatePasswordStrength } from "@/lib/auth-feedback";
import { cn } from "@/lib/utils";

interface PasswordStrengthMeterProps {
  password: string;
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const { score, label, barClassName, requirements } =
    evaluatePasswordStrength(password);

  return (
    <div className="space-y-2.5 rounded-xl border border-border/60 bg-muted/30 p-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-muted-foreground">
            Password strength
          </span>
          <span
            className={cn(
              "font-semibold",
              score === 0 && "text-muted-foreground",
              score === 1 && "text-destructive",
              score === 2 && "text-amber-600 dark:text-amber-400",
              score === 3 && "text-sky-600 dark:text-sky-400",
              score === 4 && "text-emerald-600 dark:text-emerald-400"
            )}
          >
            {label}
          </span>
        </div>

        <div
          className="grid grid-cols-4 gap-1.5"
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
      </div>

      <ul className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
        {requirements.map((req) => (
          <li
            key={req.id}
            className={cn(
              "flex items-center gap-1.5 transition-colors motion-reduce:transition-none",
              req.met
                ? "font-medium text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground"
            )}
          >
            {req.met ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 opacity-60" />
            )}
            <span>{req.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default PasswordStrengthMeter;
