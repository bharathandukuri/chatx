import type { RefObject } from "react";
import { AlertCircle, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useConversationConfirm } from "@/hooks/use-conversation-confirm";
import { useConversationDetails } from "@/hooks/use-conversation-details";
import { getAvatarUrl, getUserDisplayName } from "@/lib/chat-utils";
import { cn } from "@/lib/utils";
import type { PopulatedConversation, PublicUser } from "@/types/chat";
import { ConversationConfirmDialog } from "./components/conversation-confirm-dialog";
import DetailPanelActions from "./components/detail-panel/DetailPanelActions";
import DetailPanelAvatar from "./components/detail-panel/DetailPanelAvatar";
import DetailPanelHeader from "./components/detail-panel/DetailPanelHeader";
import { DetailPanelMediaSection } from "./components/detail-panel/DetailPanelMediaSection";
import { DetailPanelProfileInfo } from "./components/detail-panel/DetailPanelProfileInfo";
import GroupMembersSection from "./components/detail-panel/GroupMembersSection";

type ConversationDetailPanelProps = {
  id?: string;
  headingId?: string;
  panelRef?: RefObject<HTMLElement | null>;
  isModalOverlay?: boolean;
  isClosing?: boolean;
  onClose: () => void;
  conversation: PopulatedConversation;
  currentUser: PublicUser;
};

export function ConversationDetailPanel({
  id,
  headingId,
  panelRef,
  isModalOverlay = false,
  isClosing = false,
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
      role={isModalOverlay ? "dialog" : "complementary"}
      aria-modal={isModalOverlay ? true : undefined}
      aria-labelledby={isModalOverlay && headingId ? headingId : undefined}
      aria-label={
        !isModalOverlay ? (isGroup ? "Group details" : "Contact details") : undefined
      }
      aria-hidden={isClosing || undefined}
      inert={isClosing || undefined}
      tabIndex={isModalOverlay ? -1 : undefined}
      className={cn(
        "fixed inset-0 z-(--z-drawer) flex h-full w-full flex-col overflow-hidden bg-sidebar outline-none md:inset-y-0 md:right-0 md:left-auto md:w-80 md:border-l md:border-border md:shadow-2xl xl:static xl:z-auto xl:w-[340px] xl:shrink-0 xl:shadow-none",
        "animate-in slide-in-from-right duration-200 transition-[transform,opacity] ease-out motion-reduce:animate-none motion-reduce:transition-none",
        isClosing && "pointer-events-none translate-x-full opacity-0"
      )}
    >
      <DetailPanelHeader
        isGroup={isGroup}
        onClose={onClose}
        headingId={headingId}
      />

      <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5">
        <div className="flex flex-col items-center space-y-3 border-b border-border/50 pb-5 text-center">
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

          {isGroup && isCurrentUserAdmin && failedGroupAvatarFile && (
            <div
              data-slot="group-avatar-retry-banner"
              role="alert"
              className="w-full rounded-xl border border-destructive/30 bg-destructive-soft p-3 text-left text-destructive-soft-foreground"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">
                      Group created, photo upload failed
                    </p>
                    <p className="mt-0.5 truncate text-[11px] opacity-85">
                      {failedGroupAvatarFile.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDismissFailedGroupAvatar}
                  disabled={isRetryingGroupAvatar}
                  aria-label="Dismiss group photo upload failure notice"
                  className="rounded-md p-1 opacity-75 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
                >
                  <X className="size-3.5" />
                </button>
              </div>

              <div className="mt-2.5 flex justify-end">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={isRetryingGroupAvatar}
                  onClick={() => void handleRetryGroupAvatar()}
                  className="border-destructive/30 bg-card text-foreground hover:bg-muted"
                >
                  {isRetryingGroupAvatar ? (
                    <Spinner className="mr-1.5 size-3" />
                  ) : (
                    <RefreshCw className="mr-1.5 size-3" />
                  )}
                  {isRetryingGroupAvatar ? "Retrying..." : "Retry upload"}
                </Button>
              </div>
            </div>
          )}
        </div>

        {!isGroup && (
          <DetailPanelMediaSection
            conversationId={conversation._id}
            lastMessageId={conversation.lastMessage?._id}
          />
        )}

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

        {(!isGroup ||
          conversation.participants.some(
            (participant) => participant && participant._id === currentUser._id
          )) && (
          <>
            <DetailPanelActions
              isGroup={isGroup}
              otherUser={otherUser}
              isBlocked={isBlocked}
              checkingBlock={checkingBlock}
              isUpdatingBlock={isUpdatingBlock}
              isMuted={isMuted}
              isOnlyAdmin={!!isOnlyAdmin}
              isCurrentUserAdmin={!!isCurrentUserAdmin}
              onToggleMute={handleToggleMute}
              onBlockToggle={handleBlockToggle}
              onLeaveGroup={requestLeave}
              onDeleteGroup={requestDelete}
            />

            {isGroup && (
              <DetailPanelMediaSection
                conversationId={conversation._id}
                lastMessageId={conversation.lastMessage?._id}
              />
            )}
          </>
        )}
      </div>

      <ConversationConfirmDialog {...confirmDialogProps} />
    </aside>
  );
}

export default ConversationDetailPanel;
