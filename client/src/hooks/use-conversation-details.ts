import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useGetBlockedUsers } from "@/api/hooks/user";
import { editConversationDetails } from "@/api/methods/conversation";
import { blockUser, unblockUser } from "@/api/methods/user";
import { useConversationActions } from "@/hooks/use-conversation-actions";
import { revokeBlobUrl } from "@/lib/blob-urls";
import { getOtherParticipant } from "@/lib/chat-utils";
import { useChatStore } from "@/store/chat";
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

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const onConversationUpdated = useChatStore((s) => s.onConversationUpdated);
  const { removeConversation, leaveGroup } = useConversationActions();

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
    if (!editName.trim()) {
      toast.error("Group name cannot be empty");
      return;
    }
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("name", editName.trim());
      formData.append("description", editDesc.trim());
      if (avatarFile) formData.append("groupAvatar", avatarFile);
      if (removeAvatar) formData.append("removeAvatar", "true");

      const res = await editConversationDetails(conversation._id, formData);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
        revokeBlobUrl(avatarPreview);
        setAvatarFile(null);
        setAvatarPreview(null);
        setRemoveAvatar(false);
        setIsEditingDetails(false);
        toast.success("Group details updated");
      }
    } catch (err) {
      toast.error("Failed to update group details");
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBlockToggle = async () => {
    if (!otherUser) return;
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
      toast.error("Failed to update block status");
      console.error(err);
    }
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
    isEditingDetails,
    editName,
    setEditName,
    editDesc,
    setEditDesc,
    avatarPreview,
    removeAvatar,
    fileInputRef,
    isSubmitting,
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
