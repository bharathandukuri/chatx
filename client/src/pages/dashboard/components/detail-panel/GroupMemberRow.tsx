import { useState } from "react";
import { MoreVertical, ShieldCheck, UserMinus } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/UserAvatar";
import { DELETED_USER_NAME, getUserDisplayName } from "@/lib/chat-utils";
import type { PublicUser } from "@/types/chat";

type GroupMemberRowProps = {
  member: PublicUser | null;
  isSelf: boolean;
  isMemberAdmin: boolean;
  isCurrentUserAdmin: boolean;
  isBusy?: boolean;
  onMakeAdmin: (userId: string) => void;
  onRemoveMember: (userId: string) => void;
};

export function GroupMemberRow({
  member,
  isSelf,
  isMemberAdmin,
  isCurrentUserAdmin,
  isBusy = false,
  onMakeAdmin,
  onRemoveMember,
}: GroupMemberRowProps) {
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);

  if (!member) {
    return (
      <div className="flex items-center justify-between rounded-xl p-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar user={null} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-muted-foreground">
              {DELETED_USER_NAME}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const displayName = getUserDisplayName(member);

  return (
    <>
      <div className="flex items-center justify-between gap-2 rounded-xl p-2 transition-colors hover:bg-row-hover">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar user={member} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">
              {displayName}{" "}
              {isSelf && (
                <span className="text-[10px] font-medium text-muted-foreground">
                  (You)
                </span>
              )}
            </p>
            {member.username && (
              <p className="truncate text-[10px] text-muted-foreground">
                @{member.username}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isMemberAdmin && (
            <span className="rounded-full border border-row-selected-border/30 bg-row-selected px-2 py-0.5 text-[10px] font-semibold text-primary-text">
              Admin
            </span>
          )}

          {isCurrentUserAdmin && !isSelf && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  disabled={isBusy}
                  aria-label={`Member actions for ${displayName}`}
                  className="rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <MoreVertical className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {!isMemberAdmin && (
                  <DropdownMenuItem
                    disabled={isBusy}
                    onClick={() => onMakeAdmin(member._id)}
                  >
                    <ShieldCheck className="mr-2 size-4" />
                    Make admin
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  disabled={isBusy}
                  onClick={() =>
                    requestAnimationFrame(() => setConfirmRemoveOpen(true))
                  }
                  className="text-destructive focus:bg-destructive-soft focus:text-destructive-soft-foreground"
                >
                  <UserMinus className="mr-2 size-4" />
                  Remove
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <AlertDialog open={confirmRemoveOpen} onOpenChange={setConfirmRemoveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {displayName}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will be removed from this group and will no longer receive
              new messages.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive-solid"
              onClick={() => onRemoveMember(member._id)}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
