import { Link } from "react-router-dom";
import { useGetMe } from "@/api/hooks/user";
import { useDialogParam } from "@/hooks/use-dialog-param";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsPageHeader } from "@/components/settings/SettingsPageHeader";
import { AtSign, ChevronRight, KeyRound, Mail, RefreshCw, Trash2 } from "lucide-react";
import { ChangeUsernameDialog } from "./ChangeUsernameDialog";
import { ChangeEmailDialog } from "./ChangeEmailDialog";
import { ChangePasswordDialog } from "./ChangePasswordDialog";
import { DeleteAccountDialog } from "./DeleteAccountDialog";

type DialogType = "username" | "email" | "password" | "delete";

export function AccountTab() {
  const { data: meData, isLoading, isError, refetch } = useGetMe();
  const currentUser = meData?.data?.user;

  const { activeDialog, openDialog, closeDialog } =
    useDialogParam<DialogType>();

  return (
    <div className="animate-in space-y-6 duration-300 fade-in">
      <SettingsPageHeader
        title="Account"
        description="Manage your sign-in credentials, password, and account deletion."
      />

      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading account settings"
          className="space-y-3 rounded-xl border border-border/80 bg-card p-4 shadow-xs"
        >
          <Skeleton className="h-12 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-lg" />
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border/80 bg-card p-8 text-center shadow-xs"
        >
          <p className="text-sm font-medium text-foreground">
            Could not load account details
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : (
        <>

      <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <AtSign className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">Username</p>
              <p className="truncate text-xs text-muted-foreground">
                {currentUser?.username ? `@${currentUser.username}` : "Not set"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 gap-1.5"
            onClick={() => openDialog("username")}
          >
            Change
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <Mail className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                Email Address
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {currentUser?.email || "Not set"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 gap-1.5"
            onClick={() => openDialog("email")}
          >
            Change
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <KeyRound className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">Password</p>
              <p className="text-xs text-muted-foreground">
                Update your password and sign out other devices
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 gap-1.5"
            onClick={() => openDialog("password")}
          >
            Change
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <section className="space-y-3" aria-label="Danger zone">
        <h2 className="px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Danger Zone
        </h2>
        <div className="rounded-xl border border-destructive/30 bg-card shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-soft-foreground">
                <Trash2 className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  Delete Account
                </p>
                <p className="text-xs text-muted-foreground">
                  Permanently delete your account and all messages
                </p>
              </div>
            </div>
            <Button
              type="button"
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
      </section>

      <ChangeUsernameDialog
        open={activeDialog === "username"}
        onClose={closeDialog}
        currentUsername={currentUser?.username}
        userEmail={currentUser?.email}
      />

      <ChangeEmailDialog
        open={activeDialog === "email"}
        onClose={closeDialog}
        userEmail={currentUser?.email}
      />

      <ChangePasswordDialog
        open={activeDialog === "password"}
        onClose={closeDialog}
        userEmail={currentUser?.email}
      />

      <DeleteAccountDialog
        open={activeDialog === "delete"}
        onClose={closeDialog}
        userEmail={currentUser?.email}
      />

      <p className="text-xs text-muted-foreground">
        Learn what happens to your profile, DMs, and group messages on account
        deletion in our{" "}
        <Link
          to="/privacy"
          className="font-medium text-primary-text underline-offset-4 hover:underline"
        >
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link
          to="/terms"
          className="font-medium text-primary-text underline-offset-4 hover:underline"
        >
          Terms of Service
        </Link>
        .
      </p>
        </>
      )}
    </div>
  );
}
export default AccountTab;
