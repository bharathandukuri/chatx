import type { RefObject } from "react";
import { useConversationConfirm } from "@/hooks/use-conversation-confirm";
import { useConversationDetails } from "@/hooks/use-conversation-details";
import { getAvatarUrl, getUserDisplayName } from "@/lib/chat-utils";
import type { PopulatedConversation, PublicUser } from "@/types/chat";
import { ConversationConfirmDialog } from "./components/conversation-confirm-dialog";
import DetailPanelActions from "./components/detail-panel/DetailPanelActions";
import DetailPanelAvatar from "./components/detail-panel/DetailPanelAvatar";
import DetailPanelHeader from "./components/detail-panel/DetailPanelHeader";
import { DetailPanelProfileInfo } from "./components/detail-panel/DetailPanelProfileInfo";
import GroupMembersSection from "./components/detail-panel/GroupMembersSection";

type ConversationDetailPanelProps = {
  id?: string;
  headingId?: string;
  panelRef?: RefObject<HTMLElement | null>;
  isModalOverlay?: boolean;
  onClose: () => void;
  conversation: PopulatedConversation;
  currentUser: PublicUser;
};

export function ConversationDetailPanel({
  id,
  headingId,
  panelRef,
  isModalOverlay = false,
  onClose,
  conversation,
  currentUser,
}: ConversationDetailPanelProps) {
  const {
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
  } = useConversationDetails({ conversation, currentUser, onClose });

  const { requestDelete, requestLeave, confirmDialogProps } =
    useConversationConfirm({
      conversation,
      currentUserId: currentUser._id,
      onSuccess: onClose,
    });

  return (
    <aside
      id={id}
      ref={panelRef}
      role={isModalOverlay ? "dialog" : undefined}
      aria-modal={isModalOverlay ? true : undefined}
      aria-labelledby={isModalOverlay && headingId ? headingId : undefined}
      aria-label={!isModalOverlay ? (isGroup ? "Group details" : "Contact details") : undefined}
      tabIndex={isModalOverlay ? -1 : undefined}
      className="fixed inset-0 z-(--z-drawer) flex h-full w-full flex-col overflow-hidden bg-sidebar outline-none md:inset-y-0 md:left-auto md:right-0 md:w-80 md:border-l md:border-border md:shadow-2xl xl:static xl:z-auto xl:w-[340px] xl:shrink-0 xl:shadow-none"
    >
      <DetailPanelHeader
        isGroup={isGroup}
        onClose={onClose}
        headingId={headingId}
      />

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

          <DetailPanelProfileInfo
            isGroup={isGroup}
            isEditingDetails={isEditingDetails}
            isCurrentUserAdmin={isCurrentUserAdmin}
            isSubmitting={isSubmitting}
            conversationName={conversation.name}
            conversationDescription={conversation.description}
            editName={editName}
            editDesc={editDesc}
            otherUser={otherUser}
            onEditNameChange={setEditName}
            onEditDescChange={setEditDesc}
            onStartEditing={startEditing}
            onCancelEditing={cancelEditing}
            onSaveDetails={handleSaveDetails}
          />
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
          onLeaveGroup={requestLeave}
          onDeleteGroup={requestDelete}
        />
      </div>

      <ConversationConfirmDialog {...confirmDialogProps} />
    </aside>
  );
}

export default ConversationDetailPanel;
