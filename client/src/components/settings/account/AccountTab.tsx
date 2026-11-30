import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { useGetMe } from "@/api/hooks/user";
import { Button } from "@/components/ui/button";
import { AtSign, ChevronRight, Mail, Trash2 } from "lucide-react";
import { ChangeUsernameDialog } from "./ChangeUsernameDialog";
import { ChangeEmailDialog } from "./ChangeEmailDialog";
import { DeleteAccountDialog } from "./DeleteAccountDialog";

type DialogType = "username" | "email" | "delete" | null;

export function AccountTab() {
  const { data: meData } = useGetMe();
  const currentUser = meData?.data?.user;

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const activeDialog = (searchParams.get("dialog") as DialogType) ?? null;

  const openDialog = (dialog: DialogType) => {
    if (dialog) {
      navigate(`?dialog=${dialog}`, { replace: true });
    } else {
      navigate(".", { replace: true });
    }
  };

  const closeDialog = () => navigate(".", { replace: true });

  return (
    <div className="animate-in space-y-6 duration-300 fade-in">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Account</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your account credentials and access settings.
        </p>
      </div>

      <div className="divide-y divide-border/50 rounded-xl border border-border/50 bg-card shadow-xs">
        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <AtSign className="h-4.5 w-4.5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">Username</p>
              <p className="text-xs text-muted-foreground">
                {currentUser?.username ? `@${currentUser.username}` : "Not set"}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 gap-1.5"
            onClick={() => openDialog("username")}
          >
            Change
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Mail className="h-4.5 w-4.5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">Email Address</p>
              <p className="text-xs text-muted-foreground">
                {currentUser?.email || "Not set"}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 gap-1.5"
            onClick={() => openDialog("email")}
          >
            Change
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-destructive/10">
              <Trash2 className="h-4.5 w-4.5 text-destructive" />
            </div>
            <div>
              <p className="text-sm font-medium text-destructive">
                Delete Account
              </p>
              <p className="text-xs text-muted-foreground">
                Permanently delete your account and all data
              </p>
            </div>
          </div>
          <Button
            variant="destructive"
            size="sm"
            className="shrink-0 gap-1.5"
            onClick={() => openDialog("delete")}
          >
            Delete
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <ChangeUsernameDialog
        open={activeDialog === "username"}
        onClose={closeDialog}
        currentUsername={currentUser?.username}
      />

      <ChangeEmailDialog
        open={activeDialog === "email"}
        onClose={closeDialog}
      />

      <DeleteAccountDialog
        open={activeDialog === "delete"}
        onClose={closeDialog}
      />

      <p className="text-xs text-muted-foreground">
        Learn what happens to your profile, DMs, and group messages on account
        deletion in our{" "}
        <Link
          to="/privacy"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link
          to="/terms"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Terms of Service
        </Link>
        .
      </p>
    </div>
  );
}
export default AccountTab;
