import { toast } from "sonner";
import { deleteMessage } from "@/api/methods/messages";
import { showApiError } from "@/lib/api-error";
import { useChatStore } from "@/store/chat";
import type { MessageWithStatus, PopulatedMessage, PublicUser } from "@/types/chat";

/**
 * Encapsulates message reaction and deletion mutations so message components
 * delegate optimistic updates, rollback, and API calls through a single hook.
 */
export function useMessageActions() {
  const removeLocalMessage = useChatStore((s) => s.removeLocalMessage);
  const toggleMessageReaction = useChatStore((s) => s.toggleMessageReaction);
  const onMessageDeleted = useChatStore((s) => s.onMessageDeleted);

  const toggleReaction = async (params: {
    conversationId: string;
    messageId: string;
    emoji: string;
    currentUser: PublicUser;
  }) => {
    await toggleMessageReaction(params);
  };

  const removeMessage = async (
    message: PopulatedMessage | MessageWithStatus,
    status: string
  ) => {
    if (status === "error") {
      removeLocalMessage(message.conversationId, message.localId);
      return;
    }

    try {
      const response = await deleteMessage(message._id);
      if (response?.data?.message) {
        onMessageDeleted(response.data.message);
      }
      toast.success("Message deleted successfully");
    } catch (err) {
      showApiError(err, "Failed to delete message");
    }
  };

  return {
    toggleReaction,
    removeMessage,
  };
}
