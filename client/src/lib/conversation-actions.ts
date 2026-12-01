import { AxiosError } from "axios";
import type { PopulatedConversation } from "@/types/chat";

export type LeaveConversationResponse = {
  data?: {
    conversation?: PopulatedConversation;
    deleted?: boolean;
  };
};

export type ExecuteLeaveGroupParams = {
  conversationId: string;
  leaveConversationFn: (
    conversationId: string
  ) => Promise<LeaveConversationResponse>;
  onConversationUpdated: (conversation: PopulatedConversation) => void;
  removeConversationLocally: (conversationId: string) => void;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
  logError?: (err: unknown) => void;
};

/**
 * Leaves a group conversation on the server before removing local state.
 * Keeps the user in the group and reports an error if the request fails.
 */
export async function executeLeaveGroup({
  conversationId,
  leaveConversationFn,
  onConversationUpdated,
  removeConversationLocally,
  onClose,
  onSuccess,
  onError,
  logError = console.error,
}: ExecuteLeaveGroupParams): Promise<boolean> {
  try {
    const res = await leaveConversationFn(conversationId);
    if (res.data?.conversation) {
      onConversationUpdated(res.data.conversation);
    }
    removeConversationLocally(conversationId);
    onClose();
    onSuccess("Left group successfully");
    return true;
  } catch (err) {
    logError(err);
    const serverMessage =
      err instanceof AxiosError
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
    onError(serverMessage || "Failed to leave group");
    return false;
  }
}
