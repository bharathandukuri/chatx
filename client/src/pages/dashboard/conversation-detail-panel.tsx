import { useConversationDetails } from "@/hooks/use-conversation-details";
import { getAvatarUrl, getUserDisplayName } from "@/lib/chat-utils";
import type { PopulatedConversation, PublicUser } from "@/types/chat";
import DetailPanelActions from "./components/detail-panel/DetailPanelActions";
import DetailPanelAvatar from "./components/detail-panel/DetailPanelAvatar";
import DetailPanelHeader from "./components/detail-panel/DetailPanelHeader";
import { DetailPanelProfileInfo } from "./components/detail-panel/DetailPanelProfileInfo";
import GroupMembersSection from "./components/detail-panel/GroupMembersSection";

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
    handleLeaveGroup,
    handleDeleteGroup,
  } = useConversationDetails({ conversation, currentUser, onClose });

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
          onLeaveGroup={handleLeaveGroup}
          onDeleteGroup={handleDeleteGroup}
        />
      </div>
    </div>
  );
}

export default ConversationDetailPanel;
