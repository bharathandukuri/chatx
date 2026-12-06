import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  addParticipant,
  makeAdmin,
  removeParticipant,
} from "@/api/methods/conversation";
import { searchUsers } from "@/api/methods/user";
import { showApiError } from "@/lib/api-error";
import type { PopulatedConversation, PublicUser } from "@/types/chat";

type UseGroupMembersOptions = {
  conversationId: string;
  participants: (PublicUser | null)[];
  onConversationUpdated: (conversation: PopulatedConversation) => void;
};

/**
 * Manages group member search, invitation, removal, and admin promotion.
 */
export function useGroupMembers({
  conversationId,
  participants,
  onConversationUpdated,
}: UseGroupMembersOptions) {
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PublicUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);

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
        .catch((err) => {
          console.error(err);
          if (!cancelled) {
            showApiError(err, "Failed to search users");
          }
        })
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
    setBusyMemberId(userId);
    try {
      const res = await addParticipant(conversationId, userId);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
        setIsAddingMember(false);
        setMemberSearchQuery("");
        toast.success("Member added successfully");
      }
    } catch (err) {
      showApiError(err, "Failed to add member");
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    setBusyMemberId(userId);
    try {
      const res = await removeParticipant(conversationId, userId);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
        toast.success("Member removed successfully");
      }
    } catch (err) {
      console.error(err);
      showApiError(err, "Failed to remove member");
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleMakeAdmin = async (userId: string) => {
    setBusyMemberId(userId);
    try {
      const res = await makeAdmin(conversationId, userId);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
        toast.success("Promoted to admin successfully");
      }
    } catch (err) {
      console.error(err);
      showApiError(err, "Failed to promote member");
    } finally {
      setBusyMemberId(null);
    }
  };

  return {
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
  };
}
