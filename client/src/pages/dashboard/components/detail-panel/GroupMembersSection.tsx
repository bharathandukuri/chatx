import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGroupMembers } from "@/hooks/use-group-members";
import type { PopulatedConversation, PublicUser } from "@/types/chat";
import { AddMemberBox } from "./AddMemberBox";
import { GroupMemberRow } from "./GroupMemberRow";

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
  const {
    isAddingMember,
    setIsAddingMember,
    memberSearchQuery,
    setMemberSearchQuery,
    displayedSearchResults,
    isSearching,
    handleAddMember,
    handleRemoveMember,
    handleMakeAdmin,
  } = useGroupMembers({
    conversationId,
    participants,
    onConversationUpdated,
  });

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
        <AddMemberBox
          query={memberSearchQuery}
          onQueryChange={setMemberSearchQuery}
          isSearching={isSearching}
          results={displayedSearchResults}
          onAddMember={handleAddMember}
        />
      )}

      <div className="space-y-2">
        {participants.map((member, idx) => (
          <GroupMemberRow
            key={member ? member._id : `deleted-member-${idx}`}
            member={member}
            isSelf={Boolean(member) && member!._id === currentUser._id}
            isMemberAdmin={
              Boolean(member) &&
              adminList.some((a) => Boolean(a) && a!._id === member!._id)
            }
            isCurrentUserAdmin={isCurrentUserAdmin}
            onMakeAdmin={handleMakeAdmin}
            onRemoveMember={handleRemoveMember}
          />
        ))}
      </div>
    </div>
  );
}

export default GroupMembersSection;
