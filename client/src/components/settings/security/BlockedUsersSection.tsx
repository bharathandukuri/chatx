import { useGetBlockedUsers, useUnblockUser } from "@/api/hooks/user";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AxiosError } from "axios";
import { Ban } from "lucide-react";
import { toast } from "sonner";
import { getAvatarUrl, getInitials, getUserDisplayName } from "@/lib/chat-utils";

export function BlockedUsersSection() {
  const { data: blockedUsersData, isLoading: blockedUsersLoading } =
    useGetBlockedUsers();
  const blockedUsers = (blockedUsersData?.data?.blockedUsers || []).filter(Boolean);
  const unblockMutation = useUnblockUser();

  const handleUnblockUser = async (userId: string) => {
    try {
      await unblockMutation.mutateAsync(userId);
      toast.success("User unblocked successfully");
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(err?.response?.data?.message || "Failed to unblock user");
      }
      console.error(err);
    }
  };

  return (
    <div>
      <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Blocked Users
      </h2>
      <div className="divide-y divide-border/50 rounded-xl border border-border/50 bg-card shadow-xs">
        {blockedUsersLoading ? (
          <div className="flex items-center justify-center p-8">
            <Spinner className="h-6 w-6 animate-spin text-primary" />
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
            return (
              <div
                key={user._id}
                className="flex items-center justify-between gap-4 p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-muted">
                    {getAvatarUrl(user.avatar) ? (
                      <img
                        src={getAvatarUrl(user.avatar)}
                        alt={displayName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-bold text-muted-foreground uppercase">
                        {getInitials(user.name)}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{displayName}</p>
                    {user.username && (
                      <p className="text-xs text-muted-foreground">
                        @{user.username}
                      </p>
                    )}
                  </div>
                </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleUnblockUser(user._id)}
                disabled={unblockMutation.isPending}
              >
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
