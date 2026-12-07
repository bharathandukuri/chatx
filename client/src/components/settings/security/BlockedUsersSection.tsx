import { useGetBlockedUsers, useUnblockUser } from "@/api/hooks/user";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Ban } from "lucide-react";
import { showApiError } from "@/lib/api-error";
import { toast } from "sonner";
import { UserAvatar } from "@/components/UserAvatar";
import { getUserDisplayName } from "@/lib/chat-utils";

function BlockedUsersSkeleton() {
  return (
    <div className="divide-y divide-border/60" aria-busy="true">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-28 rounded-md" />
              <Skeleton className="h-3 w-20 rounded-md" />
            </div>
          </div>
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function BlockedUsersSection() {
  const {
    data: blockedUsersData,
    isLoading: blockedUsersLoading,
    isError,
    refetch,
  } = useGetBlockedUsers();
  const blockedUsers = (blockedUsersData?.data?.blockedUsers || []).filter(
    Boolean
  );
  const unblockMutation = useUnblockUser();

  const handleUnblockUser = async (userId: string) => {
    try {
      await unblockMutation.mutateAsync(userId);
      toast.success("User unblocked successfully");
    } catch (err) {
      showApiError(err, "Failed to unblock user");
      console.error(err);
    }
  };

  return (
    <div>
      <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Blocked Accounts ({blockedUsers.length})
      </h2>
      <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card shadow-xs">
        {blockedUsersLoading ? (
          <BlockedUsersSkeleton />
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="text-sm font-medium text-foreground">
              Could not load blocked users
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
            >
              Try again
            </Button>
          </div>
        ) : blockedUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <Ban className="mb-2 h-8 w-8 text-muted-foreground/50" />
            <p className="text-sm font-medium text-muted-foreground">
              No blocked users
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground/75">
              Users you block will appear here
            </p>
          </div>
        ) : (
          blockedUsers.map((user) => {
            const displayName = getUserDisplayName(user);
            const isRowPending =
              unblockMutation.isPending &&
              unblockMutation.variables === user._id;
            return (
              <div
                key={user._id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar user={user} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {displayName}
                    </p>
                    {user.username && (
                      <p className="truncate text-xs text-muted-foreground">
                        @{user.username}
                      </p>
                    )}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleUnblockUser(user._id)}
                  disabled={unblockMutation.isPending}
                >
                  {isRowPending && <Spinner className="mr-1.5 size-3.5" />}
                  Unblock
                </Button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
export default BlockedUsersSection;
