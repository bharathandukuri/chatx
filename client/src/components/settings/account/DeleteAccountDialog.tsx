import { useState } from "react";
import { useDeleteAccount } from "@/api/hooks/user";
import useAuth from "@/context/auth.context";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { ShieldAlert } from "lucide-react";
import { AxiosError } from "axios";

interface DeleteAccountDialogProps {
  open: boolean;
  onClose: () => void;
}

export function DeleteAccountDialog({
  open,
  onClose,
}: DeleteAccountDialogProps) {
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const deleteAccountMutation = useDeleteAccount();
  const { clearAuth } = useAuth();

  const handleClose = () => {
    setDeleteConfirmText("");
    onClose();
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE") {
      toast.error("Please type DELETE to confirm");
      return;
    }
    try {
      await deleteAccountMutation.mutateAsync();
      toast.success("Your account has been permanently deleted");
      handleClose();
      clearAuth();
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(err?.response?.data?.message || "Failed to delete account");
      }
      console.error(err);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-5 w-5" />
            Delete Account?
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3 pt-1">
            <span className="block text-sm">
              This action is <strong>irreversible</strong>. All your
              conversations, attachments, and profile data will be permanently
              removed.
            </span>
            <div className="space-y-2 pt-1 text-foreground">
              <Label htmlFor="delete-confirm" className="text-xs font-semibold">
                Type <span className="font-bold text-destructive">DELETE</span>{" "}
                to confirm:
              </Label>
              <Input
                id="delete-confirm"
                type="text"
                placeholder="DELETE"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="border-destructive/30 focus-visible:ring-destructive/20"
              />
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={handleClose}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleDeleteAccount}
            disabled={
              deleteConfirmText !== "DELETE" || deleteAccountMutation.isPending
            }
          >
            {deleteAccountMutation.isPending ? (
              <>
                <Spinner className="mr-2" /> Deleting...
              </>
            ) : (
              "Delete My Account"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
