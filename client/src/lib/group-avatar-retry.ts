import type { PopulatedConversation } from "../types/conversation.ts";
import { getApiErrorMessage } from "./api-error.ts";

export interface GroupCreateWithAvatarResult {
  conversation: PopulatedConversation | null;
  avatarUploadFailed: boolean;
}

/**
 * Executes group creation followed by an optional group-picture upload.
 * If the group succeeds but the picture upload fails, preserves the pending file
 * so Group Info can retry cleanly without duplicating the group.
 */
export async function executeCreateGroupWithOptionalAvatar(params: {
  name: string;
  participantIds: string[];
  avatarFile?: File | null;
  createGroupFn: (payload: {
    name: string;
    participants: string[];
  }) => Promise<{ data?: { conversation?: PopulatedConversation } }>;
  uploadGroupAvatarFn: (
    conversationId: string,
    payload: FormData
  ) => Promise<{ data?: { conversation?: PopulatedConversation } }>;
  onCreated: (conversation: PopulatedConversation) => void;
  setPendingRetryAvatar: (conversationId: string, file: File) => void;
  clearPendingRetryAvatar: (conversationId: string) => void;
  onCreateError: (err: unknown, fallbackMessage: string) => void;
  onAvatarUploadFailed: (message: string, conversationId: string) => void;
}): Promise<GroupCreateWithAvatarResult> {
  let newConversation: PopulatedConversation | null = null;
  try {
    const res = await params.createGroupFn({
      name: params.name,
      participants: params.participantIds,
    });
    newConversation = res.data?.conversation ?? null;
  } catch (err) {
    params.onCreateError(err, "Failed to create group");
    return { conversation: null, avatarUploadFailed: false };
  }

  if (!newConversation) {
    return { conversation: null, avatarUploadFailed: false };
  }

  params.onCreated(newConversation);

  if (!params.avatarFile) {
    params.clearPendingRetryAvatar(newConversation._id);
    return { conversation: newConversation, avatarUploadFailed: false };
  }

  try {
    const formData = new FormData();
    formData.append("name", newConversation.name || params.name);
    formData.append("groupAvatar", params.avatarFile);
    const updatedRes = await params.uploadGroupAvatarFn(
      newConversation._id,
      formData
    );
    const updatedConversation = updatedRes.data?.conversation ?? newConversation;
    params.onCreated(updatedConversation);
    params.clearPendingRetryAvatar(updatedConversation._id);
    return { conversation: updatedConversation, avatarUploadFailed: false };
  } catch (uploadErr) {
    params.setPendingRetryAvatar(newConversation._id, params.avatarFile);
    const reason = getApiErrorMessage(uploadErr, "upload error");
    params.onAvatarUploadFailed(
      `Group created, but failed to upload the picture (${reason}). You can retry from Group Info.`,
      newConversation._id
    );
    return { conversation: newConversation, avatarUploadFailed: true };
  }
}

/**
 * Retries a previously failed follow-up group picture upload from Group Info.
 */
export async function executeRetryGroupAvatarUpload(params: {
  conversationId: string;
  conversationName?: string;
  getPendingRetryAvatar: (conversationId: string) => File | undefined;
  clearPendingRetryAvatar: (conversationId: string) => void;
  uploadGroupAvatarFn: (
    conversationId: string,
    payload: FormData
  ) => Promise<{ data?: { conversation?: PopulatedConversation } }>;
  onConversationUpdated: (conversation: PopulatedConversation) => void;
  onSuccess: (message: string) => void;
  onError: (err: unknown, fallbackMessage: string) => void;
}): Promise<boolean> {
  const file = params.getPendingRetryAvatar(params.conversationId);
  if (!file) return false;

  try {
    const formData = new FormData();
    if (params.conversationName?.trim()) {
      formData.append("name", params.conversationName.trim());
    }
    formData.append("groupAvatar", file);
    const res = await params.uploadGroupAvatarFn(params.conversationId, formData);
    if (res.data?.conversation) {
      params.onConversationUpdated(res.data.conversation);
    }
    params.clearPendingRetryAvatar(params.conversationId);
    params.onSuccess("Group photo updated");
    return true;
  } catch (err) {
    params.onError(err, "Failed to upload group photo");
    return false;
  }
}
