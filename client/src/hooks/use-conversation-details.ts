import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useGetBlockedUsers } from "@/api/hooks/user";
import { editConversationDetails } from "@/api/methods/conversation";
import { blockUser, unblockUser } from "@/api/methods/user";
import { useConversationActions } from "@/hooks/use-conversation-actions";
import { showApiError } from "@/lib/api-error";
import { revokeBlobUrl } from "@/lib/blob-urls";
import { getOtherParticipant } from "@/lib/chat-utils";
import { getGroupNameError, validateAvatarFile } from "@/lib/dialog-utils";
import { useChatStore } from "@/store/chat";
import { GROUP_DESCRIPTION_MAX_LENGTH } from "../../../shared/attachment-rules.mjs";
import type { PopulatedConversation, PublicUser } from "@/types/chat";

type UseConversationDetailsOptions = {
  conversation: PopulatedConversation;
  currentUser: PublicUser;
  onClose: () => void;
};

/**
 * Manages conversation detail panel state, avatar/details editing,
 * and block/leave/delete actions.
 */
export function useConversationDetails({
  conversation,
  currentUser,
  onClose,
}: UseConversationDetailsOptions) {
  const queryClient = useQueryClient();
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [editName, setEditName] = useState(conversation.name || "");
  const [editDesc, setEditDesc] = useState(conversation.description || "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUpdatingBlock, setIsUpdatingBlock] = useState(false);
  const [isRetryingGroupAvatar, setIsRetryingGroupAvatar] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const onConversationUpdated = useChatStore((s) => s.onConversationUpdated);
  const mutedConversationIds = useChatStore((s) => s.mutedConversationIds);
  const toggleMuteConversation = useChatStore((s) => s.toggleMuteConversation);
  const failedGroupAvatarFile = useChatStore(
    (s) => s.failedGroupAvatars[conversation._id] ?? null
  );
  const retryGroupAvatarUpload = useChatStore((s) => s.retryGroupAvatarUpload);
  const clearFailedGroupAvatar = useChatStore((s) => s.clearFailedGroupAvatar);
  const { removeConversation, leaveGroup } = useConversationActions();
  const isMuted = mutedConversationIds.includes(conversation._id);

  useEffect(() => {
    return () => {
      if (avatarPreview) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const isGroup = conversation.isGroup;
  const otherUser = getOtherParticipant(
    conversation.participants,
    currentUser._id
  );
  const validAdmins = (conversation.admin ?? []).filter(
    (a): a is PublicUser => Boolean(a)
  );
  const isCurrentUserAdmin = isGroup
    ? validAdmins.some((a) => a._id === currentUser._id)
    : false;
  const isOnlyAdmin =
    isGroup &&
    isCurrentUserAdmin &&
    validAdmins.length === 1 &&
    validAdmins[0]._id === currentUser._id;

  const { data: blockedUsersData, isLoading: checkingBlock } =
    useGetBlockedUsers();

  const isBlocked = useMemo(() => {
    if (isGroup || !otherUser || !blockedUsersData?.data?.blockedUsers) {
      return false;
    }
    return blockedUsersData.data.blockedUsers.some(
      (u) => u._id === otherUser._id
    );
  }, [isGroup, otherUser, blockedUsersData]);

  const startEditing = () => {
    setIsEditingDetails(true);
    setEditName(conversation.name || "");
    setEditDesc(conversation.description || "");
    revokeBlobUrl(avatarPreview);
    setAvatarFile(null);
    setAvatarPreview(null);
    setRemoveAvatar(false);
  };

  const cancelEditing = () => {
    revokeBlobUrl(avatarPreview);
    setAvatarFile(null);
    setAvatarPreview(null);
    setRemoveAvatar(false);
    setEditName(conversation.name || "");
    setEditDesc(conversation.description || "");
    setIsEditingDetails(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      e.target.value = "";
      const validation = validateAvatarFile(file);
      if (!validation.valid) {
        toast.error(validation.reason);
        return;
      }
      revokeBlobUrl(avatarPreview);
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
      setRemoveAvatar(false);
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    revokeBlobUrl(avatarPreview);
    setAvatarPreview(null);
    setRemoveAvatar(true);
  };

  const handleSaveDetails = async () => {
    const nameError = getGroupNameError(editName, true);
    if (nameError) {
      toast.error(nameError);
      return;
    }
    const trimmedDesc = editDesc.trim();
    if (trimmedDesc.length > GROUP_DESCRIPTION_MAX_LENGTH) {
      toast.error(
        `Description cannot exceed ${GROUP_DESCRIPTION_MAX_LENGTH} characters.`
      );
      return;
    }
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("name", editName.trim());
      formData.append("description", trimmedDesc);
      if (avatarFile) formData.append("groupAvatar", avatarFile);
      if (removeAvatar) formData.append("removeAvatar", "true");

      const res = await editConversationDetails(conversation._id, formData);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
        clearFailedGroupAvatar(conversation._id);
        revokeBlobUrl(avatarPreview);
        setAvatarFile(null);
        setAvatarPreview(null);
        setRemoveAvatar(false);
        setIsEditingDetails(false);
        toast.success("Group details updated");
      }
    } catch (err) {
      showApiError(err, "Failed to update group details");
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBlockToggle = async () => {
    if (!otherUser || isUpdatingBlock) return;
    setIsUpdatingBlock(true);
    try {
      if (isBlocked) {
        await unblockUser(otherUser._id);
        toast.success("User unblocked");
      } else {
        await blockUser(otherUser._id);
        toast.success("User blocked");
      }
      queryClient.invalidateQueries({ queryKey: ["blocked-users"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
    } catch (err) {
      showApiError(err, "Failed to update block status");
      console.error(err);
    } finally {
      setIsUpdatingBlock(false);
    }
  };

  const handleToggleMute = () => {
    toggleMuteConversation(conversation._id);
    toast.success(
      isMuted
        ? "Notifications unmuted for this chat"
        : "Notifications muted for this chat"
    );
  };

  const handleRetryGroupAvatar = async () => {
    if (isRetryingGroupAvatar || !failedGroupAvatarFile) return;
    setIsRetryingGroupAvatar(true);
    try {
      await retryGroupAvatarUpload(conversation._id);
    } finally {
      setIsRetryingGroupAvatar(false);
    }
  };

  const handleDismissFailedGroupAvatar = () => {
    clearFailedGroupAvatar(conversation._id);
  };

  const handleLeaveGroup = async () => {
    await leaveGroup(conversation._id, { onConversationUpdated, onClose });
  };

  const handleDeleteGroup = async () => {
    await removeConversation(conversation._id, {
      onSuccess: onClose,
      successMessage: "Group deleted successfully",
      errorMessage: "Failed to delete group",
    });
  };

  return {
    isGroup,
    otherUser,
    isCurrentUserAdmin,
    isOnlyAdmin,
    isBlocked,
    checkingBlock,
    isUpdatingBlock,
    isMuted,
    handleToggleMute,
    isEditingDetails,
    editName,
    setEditName,
    editDesc,
    setEditDesc,
    avatarPreview,
    removeAvatar,
    fileInputRef,
    isSubmitting,
    failedGroupAvatarFile,
    isRetryingGroupAvatar,
    handleRetryGroupAvatar,
    handleDismissFailedGroupAvatar,
    onConversationUpdated,
    startEditing,
    cancelEditing,
    handleFileChange,
    handleRemoveAvatar,
    handleSaveDetails,
    handleBlockToggle,
    handleLeaveGroup,
    handleDeleteGroup,
  };
}
