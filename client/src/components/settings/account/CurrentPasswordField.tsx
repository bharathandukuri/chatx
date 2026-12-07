import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CurrentPasswordFieldProps {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  disabled?: boolean;
  userEmail?: string;
  hasUnsavedInput: boolean;
  onBeforeForgotNavigate: () => void;
}

export function CurrentPasswordField({
  id,
  label = "Current Password",
  value,
  onChange,
  error,
  disabled = false,
  userEmail,
  hasUnsavedInput,
  onBeforeForgotNavigate,
}: CurrentPasswordFieldProps) {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const navigateToForgotPassword = () => {
    setConfirmDiscard(false);
    setShowPassword(false);
    onBeforeForgotNavigate();
    navigate("/auth/forgot-password", {
      state: {
        fromAccountSettings: true,
        prefillEmail: userEmail ?? "",
      },
    });
  };

  const handleForgotClick = () => {
    if (disabled) return;
    if (hasUnsavedInput) {
      setConfirmDiscard(true);
      return;
    }
    navigateToForgotPassword();
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <button
          type="button"
          onClick={handleForgotClick}
          disabled={disabled}
          className="rounded-sm text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
        >
          Forgot password?
        </button>
      </div>

      <div className="relative">
        <Input
          id={id}
          name={id}
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="••••••••"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : `${id}-hint`}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          disabled={disabled}
          aria-label={showPassword ? "Hide password" : "Show password"}
          className="absolute top-1/2 right-3 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none"
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>

      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">
        Resetting your password signs you out of all devices.
      </p>

      {confirmDiscard && (
        <div
          role="alert"
          className="space-y-2 rounded-lg border border-destructive/30 bg-destructive-soft p-3 text-xs text-destructive-soft-foreground"
        >
          <p>
            Discard your current inputs? Continuing will close this dialog and
            note that resetting a password signs out all devices.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setConfirmDiscard(false)}
            >
              Keep editing
            </Button>
            <Button
              type="button"
              size="xs"
              onClick={navigateToForgotPassword}
            >
              Discard &amp; continue
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
