import { useState } from "react";
import { useChangePassword } from "@/api/hooks/user";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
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
import { KeyRound, Eye, EyeOff } from "lucide-react";
import {
  getApiErrorMessage,
  isInvalidPasswordError,
  showApiError,
} from "@/lib/api-error";
import { CurrentPasswordField } from "./CurrentPasswordField";

interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
  userEmail?: string;
}

export function ChangePasswordDialog({
  open,
  onClose,
  userEmail,
}: ChangePasswordDialogProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const changePasswordMutation = useChangePassword();

  const handleClose = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowNewPwd(false);
    setPasswordError(null);
    onClose();
  };

  const handlePasswordChange = async () => {
    if (changePasswordMutation.isPending) return;
    if (!currentPassword) {
      setPasswordError("Please enter your current password");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters long");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    setPasswordError(null);
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      toast.success(
        "Password changed successfully. All other devices have been signed out."
      );
      handleClose();
    } catch (err) {
      if (isInvalidPasswordError(err)) {
        setPasswordError(getApiErrorMessage(err, "Invalid current password"));
        return;
      }
      showApiError(err, "Failed to change password");
      console.error(err);
    }
  };

  const mismatch = Boolean(confirmPassword) && newPassword !== confirmPassword;
  const canSubmit =
    Boolean(currentPassword) &&
    newPassword.length >= 8 &&
    newPassword.length <= 100 &&
    newPassword === confirmPassword &&
    !changePasswordMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            Change Password
          </DialogTitle>
          <DialogDescription>
            Choose a strong password. Other active devices will be signed out,
            while this session remains signed in.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handlePasswordChange();
          }}
        >
          <div className="space-y-4 py-2">
            <CurrentPasswordField
              key={String(open)}
              id="curr-pass"
              value={currentPassword}
              onChange={(val) => {
                setCurrentPassword(val);
                if (passwordError) setPasswordError(null);
              }}
              error={passwordError}
              disabled={changePasswordMutation.isPending}
              userEmail={userEmail}
              hasUnsavedInput={Boolean(
                currentPassword || newPassword || confirmPassword
              )}
              onBeforeForgotNavigate={handleClose}
            />

            <div className="space-y-2">
              <Label htmlFor="new-pass">New Password</Label>
              <div className="relative">
                <Input
                  id="new-pass"
                  type={showNewPwd ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Min 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={changePasswordMutation.isPending}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd((v) => !v)}
                  disabled={changePasswordMutation.isPending}
                  aria-label={showNewPwd ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none"
                >
                  {showNewPwd ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <PasswordStrengthMeter password={newPassword} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-pass">Confirm New Password</Label>
              <Input
                id="confirm-pass"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={changePasswordMutation.isPending}
                aria-invalid={mismatch}
                aria-describedby={mismatch ? "confirm-pass-error" : undefined}
              />
              {mismatch && (
                <p id="confirm-pass-error" role="alert" className="px-1 text-xs text-destructive">
                  Passwords do not match
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="mt-4 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={changePasswordMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {changePasswordMutation.isPending ? (
                <>
                  <Spinner className="mr-2" /> Updating...
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
