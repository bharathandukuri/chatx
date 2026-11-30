import { useState, useEffect } from "react";
import { Search, UserPlus, UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { searchUsers } from "@/api/methods/user";
import {
  addParticipant,
  removeParticipant,
  makeAdmin,
} from "@/api/methods/conversation";
import { DELETED_USER_NAME, getAvatarUrl, getInitials, getUserDisplayName } from "@/lib/chat-utils";
import { toast } from "sonner";
import { AxiosError } from "axios";
import type { PopulatedConversation, PublicUser } from "@/types/chat";

type GroupMembersSectionProps = {
  conversationId: string;
  participants: (PublicUser | null)[];
  adminList?: (PublicUser | null)[];
  currentUser: PublicUser;
  isCurrentUserAdmin: boolean;
  onConversationUpdated: (conversation: PopulatedConversation) => void;
};

export function GroupMembersSection({
  conversationId,
  participants,
  adminList = [],
  currentUser,
  isCurrentUserAdmin,
  onConversationUpdated,
}: GroupMembersSectionProps) {
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PublicUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const trimmed = memberSearchQuery.trim();
    if (!isAddingMember || trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const delayDebounce = setTimeout(() => {
      setIsSearching(true);
      searchUsers({ search: trimmed, limit: 10 })
        .then((res) => {
          if (cancelled) return;
          const existingIds = new Set(
            participants
              .filter((p): p is PublicUser => Boolean(p))
              .map((p) => p._id)
          );
          setSearchResults(
            (res.data?.users || []).filter((u) => !existingIds.has(u._id))
          );
        })
        .catch(console.error)
        .finally(() => {
          if (!cancelled) setIsSearching(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(delayDebounce);
    };
  }, [isAddingMember, memberSearchQuery, participants]);

  const displayedSearchResults =
    memberSearchQuery.trim().length >= 2 ? searchResults : [];

  const handleAddMember = async (userId: string) => {
    try {
      const res = await addParticipant(conversationId, userId);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
        setIsAddingMember(false);
        setMemberSearchQuery("");
        toast.success("Member added successfully");
      }
    } catch (err) {
      if (err instanceof AxiosError) {
        toast.error(err.response?.data?.message || "Failed to add member");
      }
    }
  };

  const handleRemoveMember = async (userId: string) => {
    try {
      const res = await removeParticipant(conversationId, userId);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
        toast.success("Member removed successfully");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to remove member");
    }
  };

  const handleMakeAdmin = async (userId: string) => {
    try {
      const res = await makeAdmin(conversationId, userId);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
        toast.success("Promoted to admin successfully");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to promote member");
    }
  };

  return (
    <div className="space-y-3 border-b border-border/40 pb-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">
          Participants ({participants.length})
        </h3>
        {isCurrentUserAdmin && (
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1 border-emerald-500/20 text-xs text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-500"
            onClick={() => setIsAddingMember(!isAddingMember)}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add
          </Button>
        )}
      </div>

      {isAddingMember && (
        <div className="animate-in space-y-2.5 rounded-xl border border-border/40 bg-muted/20 p-3 duration-150 slide-in-from-top-2">
          <div className="relative">
            <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={memberSearchQuery}
              onChange={(e) => setMemberSearchQuery(e.target.value)}
              placeholder="Search by name or @username..."
              className="h-9 rounded-lg pl-8.5 text-xs"
              autoFocus
            />
          </div>

          {isSearching && (
            <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground">
              <Spinner className="h-3.5 w-3.5" />
              Searching...
            </div>
          )}

          {!isSearching &&
            memberSearchQuery.trim().length >= 2 &&
            displayedSearchResults.length === 0 && (
              <p className="py-3 text-center text-[11px] text-muted-foreground">
                No users found
              </p>
            )}

          {displayedSearchResults.length > 0 && (
            <div className="scrollbar-thin max-h-48 space-y-1 overflow-y-auto">
              {displayedSearchResults.map((user) => (
                <div
                  key={user._id}
                  className="flex items-center justify-between rounded-lg p-2 transition-colors hover:bg-muted/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                      {getAvatarUrl(user.avatar) ? (
                        <img
                          src={getAvatarUrl(user.avatar)}
                          alt={user.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(user.name)
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        {user.name}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        @{user.username}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className="h-7 shrink-0 px-3 text-xs"
                    onClick={() => handleAddMember(user._id)}
                  >
                    Add
                  </Button>
                </div>
              ))}
            </div>
          )}

          {memberSearchQuery.trim().length < 2 && (
            <p className="py-2 text-center text-[11px] text-muted-foreground">
              Type at least 2 characters to search for users to add
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        {participants.map((member, idx) => {
          if (!member) {
            return (
              <div
                key={`deleted-member-${idx}`}
                className="flex items-center justify-between rounded-xl p-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {getInitials(undefined)}
                  </span>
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
          const isMemberAdmin = adminList.some(
            (a) => Boolean(a) && a!._id === member._id
          );
          const isSelf = member._id === currentUser._id;
          return (
            <div
              key={member._id}
              className="flex items-center justify-between rounded-xl p-2 transition-all hover:bg-muted/30"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {getAvatarUrl(member.avatar) ? (
                    <img
                      src={getAvatarUrl(member.avatar)}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(member.name)
                  )}
                </span>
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
                        onClick={() => handleMakeAdmin(member._id)}
                      >
                        <UserCheck className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                      </Button>
                    )}
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      title="Remove from group"
                      onClick={() => handleRemoveMember(member._id)}
                    >
                      <UserX className="h-3.5 w-3.5 text-destructive hover:text-destructive/80" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default GroupMembersSection;
