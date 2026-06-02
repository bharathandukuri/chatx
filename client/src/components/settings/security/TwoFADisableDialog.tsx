import { useState } from "react";
import { useDisable2FA } from "@/api/hooks/user";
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
import { Lock, ShieldAlert } from "lucide-react";
import { AxiosError } from "axios";

interface TwoFADisableDialogProps {
  open: boolean;
  onClose: () => void;
  method: "totp" | "email";
}

export function TwoFADisableDialog({
  open,
  onClose,
  method,
}: TwoFADisableDialogProps) {
  const [disablePassword, setDisablePassword] = useState("");
  const disable2FAMutation = useDisable2FA();

  const handleClose = () => {
    setDisablePassword("");
    onClose();
  };

  const handleDisable2FA = async () => {
    if (!disablePassword) {
      toast.error("Please enter your password");
      return;
    }
    try {
      await disable2FAMutation.mutateAsync({
        currentPassword: disablePassword,
        method,
      });
      toast.success("Two-Factor Authentication disabled");
      handleClose();
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(err?.response?.data?.message || "Failed to disable 2FA");
      }
      console.error(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-5 w-5" />
            Disable Two-Factor Authentication
          </DialogTitle>
          <DialogDescription>
            Disabling 2FA will reduce the security of your account. Enter your
            password to confirm.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-xs text-destructive">
            Disabling:{" "}
            <strong>
              {method === "totp" ? "Authenticator App" : "Email OTP"}
            </strong>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="disable-pwd">Current Password</Label>
            <div className="relative">
              <Lock className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="disable-pwd"
                type="password"
                placeholder="••••••••"
                className="pl-9"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                disabled={disable2FAMutation.isPending}
              />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDisable2FA}
            disabled={!disablePassword || disable2FAMutation.isPending}
          >
            {disable2FAMutation.isPending ? (
              <>
                <Spinner className="mr-2" /> Disabling...
              </>
            ) : (
              "Disable 2FA"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export default TwoFADisableDialog;
