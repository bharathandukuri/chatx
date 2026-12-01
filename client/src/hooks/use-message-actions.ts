import { toast } from "sonner";
import { deleteMessage, reactToMessage } from "@/api/methods/messages";
import { useChatStore } from "@/store/chat";
import type { MessageWithStatus, PopulatedMessage } from "@/types/chat";

/**
 * Encapsulates message reaction and deletion mutations so message components
 * delegate API calls and store updates through a hook.
 */
export function useMessageActions() {
  const removeLocalMessage = useChatStore((s) => s.removeLocalMessage);
  const onMessageReacted = useChatStore((s) => s.onMessageReacted);
  const onMessageDeleted = useChatStore((s) => s.onMessageDeleted);

  const toggleReaction = async (messageId: string, emoji: string) => {
    try {
      const response = await reactToMessage(messageId, emoji);
      if (response?.data?.message) {
        onMessageReacted(response.data.message);
      }
    } catch {
      toast.error("Failed to update reaction");
    }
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
    } catch {
      toast.error("Failed to delete message");
    }
  };

  return {
    toggleReaction,
    removeMessage,
  };
}
