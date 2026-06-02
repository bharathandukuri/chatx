import { useForgotPassword } from "@/api/hooks/auth";
import { Button } from "@/components/ui/button";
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
import { KeyRound } from "lucide-react";
import { AxiosError } from "axios";

interface ForgotPasswordDialogProps {
  open: boolean;
  onClose: () => void;
  email?: string;
}

export function ForgotPasswordDialog({
  open,
  onClose,
  email,
}: ForgotPasswordDialogProps) {
  const forgotPasswordMutation = useForgotPassword();

  const handleSendResetLink = async () => {
    if (!email) {
      toast.error("User email not found");
      return;
    }
    try {
      await forgotPasswordMutation.mutateAsync({ email });
      toast.success("Password reset link sent to your email!");
      onClose();
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(
          err?.response?.data?.message || "Failed to send reset link"
        );
      }
      console.error(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            Reset Password
          </DialogTitle>
          <DialogDescription>
            We will send a password reset link to your email address.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="rounded-lg bg-muted/50 p-4 text-center">
            <p className="text-xs text-muted-foreground">Registered Email</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {email || "unknown"}
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSendResetLink}
            disabled={forgotPasswordMutation.isPending || !email}
          >
            {forgotPasswordMutation.isPending ? (
              <>
                <Spinner className="mr-2" /> Sending...
              </>
            ) : (
              "Send Reset Link"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export default ForgotPasswordDialog;
