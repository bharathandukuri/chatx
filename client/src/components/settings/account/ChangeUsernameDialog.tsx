import { useState } from "react";
import { useCheckUsername, useChangeUsername } from "@/api/hooks/user";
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
import { AtSign } from "lucide-react";
import { AxiosError } from "axios";

interface ChangeUsernameDialogProps {
  open: boolean;
  onClose: () => void;
  currentUsername?: string;
}

export function ChangeUsernameDialog({
  open,
  onClose,
  currentUsername,
}: ChangeUsernameDialogProps) {
  const [newUsername, setNewUsername] = useState("");
  const [usernamePassword, setUsernamePassword] = useState("");

  const changeUsernameMutation = useChangeUsername();
  const { data: usernameCheck, isFetching: checkingUsername } =
    useCheckUsername(newUsername);

  const isOwnUsername = newUsername === currentUsername;
  const usernameAvailable = isOwnUsername || usernameCheck?.data?.available;

  const handleClose = () => {
    setNewUsername("");
    setUsernamePassword("");
    onClose();
  };

  const handleUpdateUsername = async () => {
    if (!newUsername.trim()) {
      toast.error("Please enter a username");
      return;
    }
    if (!usernamePassword) {
      toast.error("Please enter your current password");
      return;
    }
    if (!usernameAvailable) {
      toast.error("Username is not available");
      return;
    }
    try {
      await changeUsernameMutation.mutateAsync({
        newUsername: newUsername.trim(),
        currentPassword: usernamePassword,
      });
      toast.success("Username updated successfully");
      handleClose();
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(
          err?.response?.data?.message || "Failed to update username"
        );
      }
      console.error(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AtSign className="h-5 w-5 text-primary" />
            Change Username
          </DialogTitle>
          <DialogDescription>
            Choose a unique username. Other users can search for you using this.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="username">New Username</Label>
            <div className="relative">
              <Input
                id="username"
                type="text"
                placeholder="username"
                value={newUsername}
                onChange={(e) =>
                  setNewUsername(
                    e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, "")
                  )
                }
                disabled={changeUsernameMutation.isPending}
                className="pr-10"
              />
              <div className="absolute top-1/2 right-3 -translate-y-1/2">
                {checkingUsername ? (
                  <Spinner className="h-4 w-4" />
                ) : newUsername.length >= 3 ? (
                  usernameAvailable ? (
                    <span className="text-xs font-semibold text-emerald-500">
                      Available
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-destructive">
                      Taken
                    </span>
                  )
                ) : null}
              </div>
            </div>
            {newUsername && newUsername.length < 3 && (
              <p className="text-[10px] text-muted-foreground">
                Must be at least 3 characters
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-pass">Current Password</Label>
            <Input
              id="user-pass"
              type="password"
              placeholder="••••••••"
              value={usernamePassword}
              onChange={(e) => setUsernamePassword(e.target.value)}
              disabled={changeUsernameMutation.isPending}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            onClick={handleUpdateUsername}
            disabled={
              !newUsername.trim() ||
              newUsername.length < 3 ||
              !usernamePassword ||
              !usernameAvailable ||
              changeUsernameMutation.isPending
            }
          >
            {changeUsernameMutation.isPending ? (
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
