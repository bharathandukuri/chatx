import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  archiveConversation,
  deleteConversation,
  leaveConversation,
  unarchiveConversation,
} from "@/api/methods/conversation";
import { showApiError } from "@/lib/api-error";
import { CHAT_BASE_PATH } from "@/lib/chat-routes";
import { executeLeaveGroup } from "@/lib/conversation-actions";
import { useChatStore } from "@/store/chat";
import type { PopulatedConversation } from "@/types/chat";

type DeleteOptions = {
  onSuccess?: () => void;
  successMessage?: string;
  errorMessage?: string;
};

type LeaveOptions = {
  onConversationUpdated: (conversation: PopulatedConversation) => void;
  onClose: () => void;
};

/**
 * Encapsulates conversation lifecycle mutations (mark read, archive, delete, leave)
 * so list items and detail panels avoid calling axios methods directly.
 */
export function useConversationActions() {
  const navigate = useNavigate();
  const { conversationId: routeConversationId } = useParams<{
    conversationId?: string;
  }>();
  const markConversationRead = useChatStore((s) => s.markConversationRead);
  const setConversationArchived = useChatStore((s) => s.setConversationArchived);
  const removeConversationLocally = useChatStore(
    (s) => s.removeConversationLocally
  );
  const toggleMuteConversation = useChatStore(
    (s) => s.toggleMuteConversation
  );

  const toggleMute = (conversationId: string) => {
    const wasMuted = useChatStore
      .getState()
      .mutedConversationIds.includes(conversationId);
    toggleMuteConversation(conversationId);
    toast.success(
      wasMuted ? "Notifications unmuted" : "Notifications muted"
    );
  };

  const markAsRead = (conversationId: string) => {
    markConversationRead(conversationId);
    toast.success("Conversation marked as read");
  };

  const toggleArchive = async (
    conversationId: string,
    currentlyArchived: boolean
  ) => {
    try {
      if (currentlyArchived) {
        const res = await unarchiveConversation(conversationId);
        setConversationArchived(
          res.data?.conversationId ?? conversationId,
          res.data?.archived ?? false
        );
        toast.success("Conversation unarchived");
      } else {
        const res = await archiveConversation(conversationId);
        setConversationArchived(
          res.data?.conversationId ?? conversationId,
          res.data?.archived ?? true
        );
        toast.success("Conversation archived");
      }
    } catch {
      toast.error("Failed to update archive status");
    }
  };

  const removeConversation = async (
    conversationId: string,
    options: DeleteOptions = {}
  ): Promise<boolean> => {
    const {
      onSuccess,
      successMessage = "Conversation deleted successfully",
      errorMessage = "Failed to delete conversation",
    } = options;

    try {
      await deleteConversation(conversationId);
      removeConversationLocally(conversationId);
      if (routeConversationId === conversationId) {
        navigate(CHAT_BASE_PATH, { replace: true });
      }
      onSuccess?.();
      toast.success(successMessage);
      return true;
    } catch (err) {
      console.error(err);
      showApiError(err, errorMessage);
      return false;
    }
  };

  const leaveGroup = async (
    conversationId: string,
    { onConversationUpdated, onClose }: LeaveOptions
  ): Promise<boolean> => {
    return executeLeaveGroup({
      conversationId,
      leaveConversationFn: leaveConversation,
      onConversationUpdated,
      removeConversationLocally,
      onClose: () => {
        if (routeConversationId === conversationId) {
          navigate(CHAT_BASE_PATH, { replace: true });
        }
        onClose();
      },
      onSuccess: (msg) => toast.success(msg),
      onError: (msg) => toast.error(msg),
    });
  };

  return {
    markAsRead,
    toggleMute,
    toggleArchive,
    removeConversation,
    leaveGroup,
  };
}
