import { UserX, LogOut, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type DetailPanelActionsProps = {
  isGroup: boolean;
  isBlocked: boolean;
  checkingBlock: boolean;
  isOnlyAdmin: boolean;
  isCurrentUserAdmin: boolean;
  onBlockToggle: () => void;
  onLeaveGroup: () => void;
  onDeleteGroup: () => void;
};

export function DetailPanelActions({
  isGroup,
  isBlocked,
  checkingBlock,
  isOnlyAdmin,
  isCurrentUserAdmin,
  onBlockToggle,
  onLeaveGroup,
  onDeleteGroup,
}: DetailPanelActionsProps) {
  return (
    <div className="space-y-4">
      {!isGroup && (
        <div className="space-y-4 border-b border-border/40 pb-6">
          <h3 className="text-sm font-semibold">Privacy & Safety</h3>
          <div className="flex flex-col gap-2">
            <Button
              variant="outline"
              className={cn(
                "h-9 w-full justify-start gap-2 border-border/50 text-xs",
                !isBlocked &&
                  "border-destructive/20 text-destructive hover:bg-destructive/5 hover:text-destructive"
              )}
              disabled={checkingBlock}
              onClick={onBlockToggle}
            >
              <UserX className="h-4 w-4 shrink-0" />
              <span>{isBlocked ? "Unblock User" : "Block User"}</span>
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {isGroup ? (
          <>
            {!isOnlyAdmin && (
              <Button
                variant="ghost"
                className="h-9 w-full justify-start gap-2 text-xs text-destructive hover:bg-destructive/5 hover:text-destructive"
                onClick={onLeaveGroup}
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Leave Group</span>
              </Button>
            )}

            {isCurrentUserAdmin && (
              <Button
                variant="ghost"
                className="h-9 w-full justify-start gap-2 text-xs text-destructive hover:bg-destructive/5 hover:text-destructive"
                onClick={onDeleteGroup}
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>
                  {isOnlyAdmin
                    ? "You are the only admin — Delete Group"
                    : "Delete Group"}
                </span>
              </Button>
            )}
          </>
        ) : (
          <Button
            variant="ghost"
            className="h-9 w-full justify-start gap-2 text-xs text-destructive hover:bg-destructive/5 hover:text-destructive"
            onClick={onDeleteGroup}
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            <span>Delete Chat</span>
          </Button>
        )}
      </div>
    </div>
  );
}

export default DetailPanelActions;
