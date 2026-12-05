import { useState } from "react";
import { useConversationActions } from "@/hooks/use-conversation-actions";
import { getConversationTitle } from "@/lib/chat-utils";
import type { ConversationConfirmKind } from "@/lib/conversation-confirm";
import { useChatStore } from "@/store/chat";
import type { PopulatedConversation } from "@/types/chat";

type UseConversationConfirmOptions = {
  conversation: PopulatedConversation;
  currentUserId?: string;
  onSuccess?: () => void;
};

/**
 * Coordinates open/pending state and API calls for the shared delete/leave
 * confirmation dialog across list rows, the chat header, and details panel.
 */
export function useConversationConfirm({
  conversation,
  currentUserId,
  onSuccess,
}: UseConversationConfirmOptions) {
  const [confirmAction, setConfirmAction] =
    useState<ConversationConfirmKind | null>(null);
  const [isPending, setIsPending] = useState(false);

  const onConversationUpdated = useChatStore((s) => s.onConversationUpdated);
  const { removeConversation, leaveGroup } = useConversationActions();

  const title = getConversationTitle(conversation, currentUserId);
  const activeParticipantCount = (conversation.participants ?? []).filter(Boolean)
    .length;
  const isOnlyParticipant =
    conversation.isGroup && activeParticipantCount <= 1;

  const requestDelete = () => {
    setConfirmAction(conversation.isGroup ? "delete-group" : "delete-dm");
  };

  const requestLeave = () => {
    if (!conversation.isGroup) return;
    setConfirmAction("leave-group");
  };

  const handleConfirm = async () => {
    if (!confirmAction || isPending) return;
    setIsPending(true);
    try {
      let ok = false;
      if (confirmAction === "leave-group") {
        ok = await leaveGroup(conversation._id, {
          onConversationUpdated,
          onClose: () => onSuccess?.(),
        });
      } else {
        ok = await removeConversation(conversation._id, {
          onSuccess,
          successMessage:
            confirmAction === "delete-group"
              ? "Group deleted successfully"
              : "Conversation deleted successfully",
          errorMessage:
            confirmAction === "delete-group"
              ? "Failed to delete group"
              : "Failed to delete conversation",
        });
      }

      if (ok) {
        setConfirmAction(null);
      }
    } finally {
      setIsPending(false);
    }
  };

  return {
    requestDelete,
    requestLeave,
    confirmDialogProps: {
      action: confirmAction,
      conversationTitle: title,
      isOnlyParticipant,
      isPending,
      onOpenChange: (open: boolean) => {
        if (!open && !isPending) setConfirmAction(null);
      },
      onConfirm: handleConfirm,
    },
  };
}
