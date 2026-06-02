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
import { AxiosError } from "axios";

interface ChangeEmailDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ChangeEmailDialog({ open, onClose }: ChangeEmailDialogProps) {
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");

  const changeEmailMutation = useChangeEmail();

  const handleClose = () => {
    setNewEmail("");
    setEmailPassword("");
    onClose();
  };

  const handleUpdateEmail = async () => {
    if (!newEmail.trim()) {
      toast.error("Please enter a valid email address");
      return;
    }
    if (!emailPassword) {
      toast.error("Please enter your current password");
      return;
    }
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
      if (err instanceof AxiosError) {
        toast.error(err?.response?.data?.message || "Failed to update email");
      }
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

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="email">New Email Address</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              disabled={changeEmailMutation.isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email-pass">Current Password</Label>
            <Input
              id="email-pass"
              type="password"
              placeholder="••••••••"
              value={emailPassword}
              onChange={(e) => setEmailPassword(e.target.value)}
              disabled={changeEmailMutation.isPending}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            onClick={handleUpdateEmail}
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
      </DialogContent>
    </Dialog>
  );
}
