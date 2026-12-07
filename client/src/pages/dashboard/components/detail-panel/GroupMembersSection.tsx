import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGroupMembers } from "@/hooks/use-group-members";
import { GROUP_MAX_PARTICIPANTS } from "@/lib/dialog-utils";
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
    busyMemberId,
    handleAddMember,
    handleRemoveMember,
    handleMakeAdmin,
  } = useGroupMembers({
    conversationId,
    participants,
    onConversationUpdated,
  });

  const isAtParticipantLimit = participants.length >= GROUP_MAX_PARTICIPANTS;

  return (
    <div className="space-y-3 border-b border-border/50 pb-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Members ({participants.length})
        </h3>
        {isCurrentUserAdmin && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={isAtParticipantLimit}
            title={
              isAtParticipantLimit
                ? `Maximum ${GROUP_MAX_PARTICIPANTS} participants reached`
                : "Add member"
            }
            onClick={() => setIsAddingMember(!isAddingMember)}
            className="gap-1 text-primary-text hover:bg-row-hover"
          >
            <UserPlus className="size-3.5" />
            {isAddingMember ? "Close" : "Add"}
          </Button>
        )}
      </div>

      {isAddingMember && (
        <AddMemberBox
          query={memberSearchQuery}
          onQueryChange={setMemberSearchQuery}
          isSearching={isSearching}
          results={displayedSearchResults}
          busyMemberId={busyMemberId}
          onAddMember={handleAddMember}
        />
      )}

      <div className="space-y-1">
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
            isBusy={Boolean(member) && busyMemberId === member!._id}
            onMakeAdmin={handleMakeAdmin}
            onRemoveMember={handleRemoveMember}
          />
        ))}
      </div>
    </div>
  );
}

export default GroupMembersSection;
