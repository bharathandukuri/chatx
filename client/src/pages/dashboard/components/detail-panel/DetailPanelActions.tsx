import { useState } from "react";
import { Bell, BellOff, Flag, LogOut, Trash2, UserX } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { getUserDisplayName } from "@/lib/chat-utils";
import type { PublicUser } from "@/types/chat";
import { ReportUserDialog } from "./ReportUserDialog";

type DetailPanelActionsProps = {
  isGroup: boolean;
  otherUser?: PublicUser;
  isBlocked: boolean;
  checkingBlock: boolean;
  isUpdatingBlock: boolean;
  isMuted: boolean;
  isOnlyAdmin: boolean;
  isCurrentUserAdmin: boolean;
  onToggleMute: () => void;
  onBlockToggle: () => void;
  onLeaveGroup: () => void;
  onDeleteGroup: () => void;
};

export function DetailPanelActions({
  isGroup,
  otherUser,
  isBlocked,
  checkingBlock,
  isUpdatingBlock,
  isMuted,
  isOnlyAdmin,
  isCurrentUserAdmin,
  onToggleMute,
  onBlockToggle,
  onLeaveGroup,
  onDeleteGroup,
}: DetailPanelActionsProps) {
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const otherName = getUserDisplayName(otherUser);

  const handleBlockClick = () => {
    if (isBlocked) {
      onBlockToggle();
      return;
    }
    setConfirmBlockOpen(true);
  };

  return (
    <>
      <div className="space-y-5">
        <section className="space-y-2.5 border-b border-border/50 pb-5">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Notifications
          </h3>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5">
            <label
              htmlFor="detail-mute-switch"
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5"
            >
              {isMuted ? (
                <BellOff className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <Bell className="size-4 shrink-0 text-foreground" />
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  Mute notifications
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {isMuted ? "Alerts are silenced" : "Alerts are active"}
                </p>
              </div>
            </label>
            <Switch
              id="detail-mute-switch"
              checked={isMuted}
              onCheckedChange={onToggleMute}
            />
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {isGroup ? "Danger zone" : "Privacy & danger zone"}
          </h3>

          {!isGroup ? (
            <div className="flex flex-col gap-2">
              {otherUser && (
                <Button
                  type="button"
                  variant={isBlocked ? "outline" : "destructive"}
                  className="h-9 w-full justify-start gap-2 text-xs"
                  disabled={checkingBlock || isUpdatingBlock}
                  onClick={handleBlockClick}
                >
                  {isUpdatingBlock ? (
                    <Spinner className="size-4 shrink-0" />
                  ) : (
                    <UserX className="size-4 shrink-0" />
                  )}
                  <span>
                    {isBlocked ? `Unblock ${otherName}` : `Block ${otherName}`}
                  </span>
                </Button>
              )}

              {otherUser && (
                <Button
                  type="button"
                  variant="destructive-outline"
                  className="h-9 w-full justify-start gap-2 text-xs"
                  onClick={() => setReportOpen(true)}
                >
                  <Flag className="size-4 shrink-0" />
                  <span>Report {otherName}</span>
                </Button>
              )}

              <Button
                type="button"
                variant="destructive"
                className="h-9 w-full justify-start gap-2 text-xs"
                onClick={onDeleteGroup}
              >
                <Trash2 className="size-4 shrink-0" />
                <span>Delete chat</span>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {!isOnlyAdmin && (
                <Button
                  type="button"
                  variant="destructive-outline"
                  className="h-9 w-full justify-start gap-2 text-xs"
                  onClick={onLeaveGroup}
                >
                  <LogOut className="size-4 shrink-0" />
                  <span>Leave group</span>
                </Button>
              )}

              {isCurrentUserAdmin && (
                <Button
                  type="button"
                  variant="destructive"
                  className="h-9 w-full justify-start gap-2 text-xs"
                  onClick={onDeleteGroup}
                >
                  <Trash2 className="size-4 shrink-0" />
                  <span>
                    {isOnlyAdmin
                      ? "Delete group (only admin)"
                      : "Delete group"}
                  </span>
                </Button>
              )}
            </div>
          )}
        </section>
      </div>

      <AlertDialog open={confirmBlockOpen} onOpenChange={setConfirmBlockOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Block {otherName}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will no longer be able to send you direct messages in this
              conversation. You can unblock them anytime from chat details or
              Settings.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive-solid"
              onClick={() => {
                onBlockToggle();
              }}
            >
              Block
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {otherUser && (
        <ReportUserDialog
          open={reportOpen}
          onOpenChange={setReportOpen}
          userId={otherUser._id}
          displayName={otherName}
        />
      )}
    </>
  );
}

export default DetailPanelActions;
