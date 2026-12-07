import { useState } from "react";
import { useChangeEmail } from "@/api/hooks/user";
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
import { Mail } from "lucide-react";
import {
  getApiErrorMessage,
  isInvalidPasswordError,
  showApiError,
} from "@/lib/api-error";
import { CurrentPasswordField } from "./CurrentPasswordField";

interface ChangeEmailDialogProps {
  open: boolean;
  onClose: () => void;
  userEmail?: string;
}

export function ChangeEmailDialog({
  open,
  onClose,
  userEmail,
}: ChangeEmailDialogProps) {
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const changeEmailMutation = useChangeEmail();

  const handleClose = () => {
    setNewEmail("");
    setEmailPassword("");
    setPasswordError(null);
    onClose();
  };

  const handleUpdateEmail = async () => {
    if (changeEmailMutation.isPending) return;
    if (!newEmail.trim()) {
      toast.error("Please enter a valid email address");
      return;
    }
    if (!emailPassword) {
      setPasswordError("Please enter your current password");
      return;
    }

    setPasswordError(null);
    try {
      await changeEmailMutation.mutateAsync({
        newEmail: newEmail.trim(),
        currentPassword: emailPassword,
      });
      toast.success(
        "Verification email sent to new address. Please check your inbox."
      );
      handleClose();
    } catch (err) {
      if (isInvalidPasswordError(err)) {
        setPasswordError(getApiErrorMessage(err, "Invalid password"));
        return;
      }
      showApiError(err, "Failed to update email");
      console.error(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            Change Email Address
          </DialogTitle>
          <DialogDescription>
            Enter your new email address. You will receive a verification link
            to confirm the change.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleUpdateEmail();
          }}
        >
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="email">New Email Address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                disabled={changeEmailMutation.isPending}
              />
            </div>

            <CurrentPasswordField
              key={String(open)}
              id="email-pass"
              value={emailPassword}
              onChange={(val) => {
                setEmailPassword(val);
                if (passwordError) setPasswordError(null);
              }}
              error={passwordError}
              disabled={changeEmailMutation.isPending}
              userEmail={userEmail}
              hasUnsavedInput={Boolean(newEmail || emailPassword)}
              onBeforeForgotNavigate={handleClose}
            />
          </div>

          <DialogFooter className="mt-4 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={changeEmailMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                !newEmail.trim() ||
                !emailPassword ||
                changeEmailMutation.isPending
              }
            >
              {changeEmailMutation.isPending ? (
                <>
                  <Spinner className="mr-2" /> Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
