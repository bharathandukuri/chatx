import { UserCheck, UserX } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import { DELETED_USER_NAME, getUserDisplayName } from "@/lib/chat-utils";
import type { PublicUser } from "@/types/chat";

type GroupMemberRowProps = {
  member: PublicUser | null;
  isSelf: boolean;
  isMemberAdmin: boolean;
  isCurrentUserAdmin: boolean;
  onMakeAdmin: (userId: string) => void;
  onRemoveMember: (userId: string) => void;
};

export function GroupMemberRow({
  member,
  isSelf,
  isMemberAdmin,
  isCurrentUserAdmin,
  onMakeAdmin,
  onRemoveMember,
}: GroupMemberRowProps) {
  if (!member) {
    return (
      <div className="flex items-center justify-between rounded-xl p-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            user={null}
            size="sm"
            fallbackClassName="bg-primary/10 font-bold text-primary"
          />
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
    <div className="flex items-center justify-between rounded-xl p-2 transition-all hover:bg-muted/30">
      <div className="flex min-w-0 items-center gap-2.5">
        <UserAvatar
          user={member}
          size="sm"
          fallbackClassName="bg-primary/10 font-bold text-primary"
        />
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold">
            {displayName}{" "}
            {isSelf && (
              <span className="text-[10px] font-normal text-muted-foreground">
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

      <div className="flex shrink-0 items-center gap-1">
        {isMemberAdmin && (
          <span className="mr-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">
            Admin
          </span>
        )}

        {isCurrentUserAdmin && !isSelf && (
          <div className="flex items-center gap-0.5">
            {!isMemberAdmin && (
              <Button
                size="icon-xs"
                variant="ghost"
                title="Promote to Admin"
                onClick={() => onMakeAdmin(member._id)}
              >
                <UserCheck className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
              </Button>
            )}
            <Button
              size="icon-xs"
              variant="ghost"
              title="Remove from group"
              onClick={() => onRemoveMember(member._id)}
            >
              <UserX className="h-3.5 w-3.5 text-destructive hover:text-destructive/80" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
