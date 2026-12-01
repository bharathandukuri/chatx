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
import {
  getApiErrorMessage,
  isInvalidPasswordError,
  showApiError,
} from "@/lib/api-error";
import { CurrentPasswordField } from "./CurrentPasswordField";

interface ChangeUsernameDialogProps {
  open: boolean;
  onClose: () => void;
  currentUsername?: string;
  userEmail?: string;
}

export function ChangeUsernameDialog({
  open,
  onClose,
  currentUsername,
  userEmail,
}: ChangeUsernameDialogProps) {
  const [newUsername, setNewUsername] = useState("");
  const [usernamePassword, setUsernamePassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const changeUsernameMutation = useChangeUsername();
  const { data: usernameCheck, isFetching: checkingUsername } =
    useCheckUsername(newUsername);

  const isOwnUsername = newUsername === currentUsername;
  const usernameAvailable = isOwnUsername || usernameCheck?.data?.available;

  const handleClose = () => {
    setNewUsername("");
    setUsernamePassword("");
    setPasswordError(null);
    onClose();
  };

  const handleUpdateUsername = async () => {
    if (changeUsernameMutation.isPending) return;
    if (!newUsername.trim()) {
      toast.error("Please enter a username");
      return;
    }
    if (!usernamePassword) {
      setPasswordError("Please enter your current password");
      return;
    }
    if (!usernameAvailable) {
      toast.error("Username is not available");
      return;
    }

    setPasswordError(null);
    try {
      await changeUsernameMutation.mutateAsync({
        newUsername: newUsername.trim(),
        currentPassword: usernamePassword,
      });
      toast.success("Username updated successfully");
      handleClose();
    } catch (err) {
      if (isInvalidPasswordError(err)) {
        setPasswordError(getApiErrorMessage(err, "Invalid password"));
        return;
      }
      showApiError(err, "Failed to update username");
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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleUpdateUsername();
          }}
        >
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="username">New Username</Label>
              <div className="relative">
                <Input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="username"
                  value={newUsername}
                  onChange={(e) =>
                    setNewUsername(
                      e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")
                    )
                  }
                  disabled={changeUsernameMutation.isPending}
                  className="pr-20"
                />
                <div className="absolute top-1/2 right-3 -translate-y-1/2">
                  {checkingUsername ? (
                    <Spinner className="h-4 w-4" />
                  ) : newUsername.length >= 3 ? (
                    usernameAvailable ? (
                      <span className="text-xs font-semibold text-teal-700 dark:text-teal-300">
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
                <p className="text-[11px] text-muted-foreground">
                  Must be at least 3 characters (letters, numbers, underscores)
                </p>
              )}
            </div>

            <CurrentPasswordField
              key={String(open)}
              id="user-pass"
              value={usernamePassword}
              onChange={(val) => {
                setUsernamePassword(val);
                if (passwordError) setPasswordError(null);
              }}
              error={passwordError}
              disabled={changeUsernameMutation.isPending}
              userEmail={userEmail}
              hasUnsavedInput={Boolean(newUsername || usernamePassword)}
              onBeforeForgotNavigate={handleClose}
            />
          </div>

          <DialogFooter className="mt-4 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={changeUsernameMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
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
        </form>
      </DialogContent>
    </Dialog>
  );
}
