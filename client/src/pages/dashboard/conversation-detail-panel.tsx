import { useState, useEffect, useRef, useMemo } from "react";
import { Edit2, Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { blockUser, unblockUser } from "@/api/methods/user";
import { useGetBlockedUsers } from "@/api/hooks/user";
import {
  editConversationDetails,
  leaveConversation,
  deleteConversation,
} from "@/api/methods/conversation";
import { useQueryClient } from "@tanstack/react-query";
import { useChatStore } from "@/store/chat";
import type { PopulatedConversation, PublicUser } from "@/types/chat";
import {
  getAvatarUrl,
  getOtherParticipant,
  getUserDisplayName,
} from "@/lib/chat-utils";
import { toast } from "sonner";

import DetailPanelHeader from "./components/detail-panel/DetailPanelHeader";
import DetailPanelAvatar from "./components/detail-panel/DetailPanelAvatar";
import GroupMembersSection from "./components/detail-panel/GroupMembersSection";
import DetailPanelActions from "./components/detail-panel/DetailPanelActions";

type ConversationDetailPanelProps = {
  onClose: () => void;
  conversation: PopulatedConversation;
  currentUser: PublicUser;
};

export function ConversationDetailPanel({
  onClose,
  conversation,
  currentUser,
}: ConversationDetailPanelProps) {
  const queryClient = useQueryClient();
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [editName, setEditName] = useState(conversation.name || "");
  const [editDesc, setEditDesc] = useState(conversation.description || "");

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (avatarPreview) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const onConversationUpdated = useChatStore((s) => s.onConversationUpdated);
  const removeConversationLocally = useChatStore(
    (s) => s.removeConversationLocally
  );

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
    if (isGroup || !otherUser || !blockedUsersData?.data?.blockedUsers)
      return false;
    return blockedUsersData.data.blockedUsers.some(
      (u) => u._id === otherUser._id
    );
  }, [isGroup, otherUser, blockedUsersData]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
      setRemoveAvatar(false);
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    if (avatarPreview) {
      URL.revokeObjectURL(avatarPreview);
    }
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
      if (avatarFile) {
        formData.append("groupAvatar", avatarFile);
      }
      if (removeAvatar) {
        formData.append("removeAvatar", "true");
      }

      const res = await editConversationDetails(conversation._id, formData);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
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
    try {
      const res = await leaveConversation(conversation._id);
      if (res.data?.conversation) {
        onConversationUpdated(res.data.conversation);
      }
      removeConversationLocally(conversation._id);
      onClose();
      toast.success("Left group successfully");
    } catch (err) {
      removeConversationLocally(conversation._id);
      onClose();
      console.error(err);
      toast.success("Left group successfully");
    }
  };

  const handleDeleteGroup = async () => {
    try {
      await deleteConversation(conversation._id);
      removeConversationLocally(conversation._id);
      onClose();
      toast.success("Group deleted successfully");
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete group");
    }
  };

  return (
    <div className="absolute inset-y-0 right-0 z-50 flex h-full w-full flex-col overflow-hidden border-border/50 bg-background md:static md:z-auto md:w-80 md:border-l lg:w-85">
      <DetailPanelHeader isGroup={isGroup} onClose={onClose} />

      <div className="scrollbar-thin min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-5">
        <div className="flex flex-col items-center space-y-3 border-b border-border/40 pb-6 text-center">
          <DetailPanelAvatar
            isGroup={isGroup}
            avatarPreview={avatarPreview}
            groupAvatarUrl={getAvatarUrl(conversation.groupAvatar) || null}
            removeAvatar={removeAvatar}
            name={
              isGroup
                ? editName || conversation.name || "Group"
                : getUserDisplayName(otherUser)
            }
            isEditingDetails={isEditingDetails}
            onFileChange={handleFileChange}
            onRemoveAvatar={handleRemoveAvatar}
            fileInputRef={fileInputRef}
            otherUserAvatarUrl={getAvatarUrl(otherUser?.avatar) || null}
            isLoading={isSubmitting}
          />

          {isGroup ? (
            isEditingDetails ? (
              <div className="w-full space-y-3 pt-2">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Group name"
                  className="text-center font-semibold"
                />
                <Input
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Group description"
                  className="text-center text-xs text-muted-foreground"
                />
                <div className="flex justify-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={isSubmitting}
                    onClick={() => setIsEditingDetails(false)}
                  >
                    <X className="mr-1 h-4 w-4" /> Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSaveDetails}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="mr-1 h-4 w-4" />
                    )}
                    Save
                  </Button>
                </div>
              </div>
            ) : (
              <div className="w-full space-y-1.5">
                <div className="flex items-center justify-center gap-2">
                  <h2 className="max-w-50 truncate text-xl font-bold tracking-tight">
                    {conversation.name}
                  </h2>
                  {isCurrentUserAdmin && (
                    <button
                      onClick={() => {
                        setIsEditingDetails(true);
                        setEditName(conversation.name || "");
                        setEditDesc(conversation.description || "");
                        setAvatarFile(null);
                        setAvatarPreview(null);
                        setRemoveAvatar(false);
                      }}
                      className="text-muted-foreground transition-all hover:text-foreground"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {conversation.description && (
                  <p className="mx-auto max-w-xs text-xs wrap-break-word text-muted-foreground">
                    {conversation.description}
                  </p>
                )}
              </div>
            )
          ) : (
            <div className="w-full space-y-1">
              <h2 className="max-w-55 truncate text-xl font-bold tracking-tight">
                {getUserDisplayName(otherUser)}
              </h2>
              {otherUser?.username && (
                <p className="text-xs text-muted-foreground">
                  @{otherUser.username}
                </p>
              )}
              {otherUser?.email && (
                <p className="truncate pt-1 text-xs text-muted-foreground opacity-80">
                  {otherUser.email}
                </p>
              )}
            </div>
          )}
        </div>

        {isGroup && (
          <GroupMembersSection
            conversationId={conversation._id}
            participants={conversation.participants}
            adminList={conversation.admin}
            currentUser={currentUser}
            isCurrentUserAdmin={!!isCurrentUserAdmin}
            onConversationUpdated={onConversationUpdated}
          />
        )}

        <DetailPanelActions
          isGroup={isGroup}
          isBlocked={isBlocked}
          checkingBlock={checkingBlock}
          isOnlyAdmin={!!isOnlyAdmin}
          isCurrentUserAdmin={!!isCurrentUserAdmin}
          onBlockToggle={handleBlockToggle}
          onLeaveGroup={handleLeaveGroup}
          onDeleteGroup={handleDeleteGroup}
        />
      </div>
    </div>
  );
}

export default ConversationDetailPanel;
