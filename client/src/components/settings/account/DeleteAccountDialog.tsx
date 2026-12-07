import { useState } from "react";
import { useDeleteAccount } from "@/api/hooks/user";
import useAuth from "@/context/auth.context";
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
import { ShieldAlert } from "lucide-react";
import {
  getApiErrorMessage,
  isInvalidPasswordError,
  showApiError,
} from "@/lib/api-error";
import { CurrentPasswordField } from "./CurrentPasswordField";

interface DeleteAccountDialogProps {
  open: boolean;
  onClose: () => void;
  userEmail?: string;
}

export function DeleteAccountDialog({
  open,
  onClose,
  userEmail,
}: DeleteAccountDialogProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const deleteAccountMutation = useDeleteAccount();
  const { clearAuth } = useAuth();

  const handleClose = () => {
    setCurrentPassword("");
    setDeleteConfirmText("");
    setPasswordError(null);
    onClose();
  };

  const handleDeleteAccount = async () => {
    if (deleteAccountMutation.isPending) return;
    if (!currentPassword) {
      setPasswordError("Please enter your current password");
      return;
    }
    if (deleteConfirmText !== "DELETE") {
      toast.error("Please type DELETE to confirm");
      return;
    }

    setPasswordError(null);
    try {
      await deleteAccountMutation.mutateAsync({ currentPassword });
      toast.success("Your account has been permanently deleted");
      handleClose();
      clearAuth();
    } catch (err) {
      if (isInvalidPasswordError(err)) {
        setPasswordError(getApiErrorMessage(err, "Invalid password"));
        return;
      }
      showApiError(err, "Failed to delete account");
      console.error(err);
    }
  };

  const canDelete =
    Boolean(currentPassword) &&
    deleteConfirmText === "DELETE" &&
    !deleteAccountMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-5 w-5" />
            Delete Account?
          </DialogTitle>
          <DialogDescription>
            This action is <strong>permanent and irreversible</strong>.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleDeleteAccount();
          }}
          className="space-y-4"
        >
          <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive-soft/75 p-3 text-xs text-destructive-soft-foreground">
            <p className="font-semibold text-destructive">
              Deleting your account permanently removes:
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Your profile, avatar, active sessions, and block/report history</li>
              <li>All 1-on-1 direct message chats and uploaded attachments</li>
              <li>
                Your group memberships (solo groups are deleted; shared group
                messages remain anonymized as &ldquo;Deleted user&rdquo;)
              </li>
            </ul>
          </div>

          <CurrentPasswordField
            key={String(open)}
            id="delete-pass"
            value={currentPassword}
            onChange={(val) => {
              setCurrentPassword(val);
              if (passwordError) setPasswordError(null);
            }}
            error={passwordError}
            disabled={deleteAccountMutation.isPending}
            userEmail={userEmail}
            hasUnsavedInput={Boolean(currentPassword || deleteConfirmText)}
            onBeforeForgotNavigate={handleClose}
          />

          <div className="space-y-1.5">
            <Label htmlFor="delete-confirm" className="text-xs font-semibold">
              Type <span className="font-bold text-destructive">DELETE</span> to
              confirm
            </Label>
            <Input
              id="delete-confirm"
              type="text"
              autoComplete="off"
              placeholder="DELETE"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              disabled={deleteAccountMutation.isPending}
              className="border-destructive/55 focus-visible:border-destructive focus-visible:ring-destructive/25"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={deleteAccountMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive-solid" disabled={!canDelete}>
              {deleteAccountMutation.isPending ? (
                <>
                  <Spinner className="mr-2" /> Deleting...
                </>
              ) : (
                "Delete My Account"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
