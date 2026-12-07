import { memo, useCallback } from "react";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  Ban,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Mic,
  Paperclip,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useConversationActions } from "@/hooks/use-conversation-actions";
import { useConversationConfirm } from "@/hooks/use-conversation-confirm";
import type { AttachmentKind } from "@/lib/attachment-utils";
import {
  formatConversationTime,
  getConversationTitle,
  getOtherParticipant,
} from "@/lib/chat-utils";
import {
  getConversationPreviewMeta,
  type PreviewTickStatus,
} from "@/lib/conversation-list-utils";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat";
import { usePresenceStore } from "@/store/presence";
import type { PopulatedConversation } from "@/types/chat";
import { ConversationConfirmDialog } from "./conversation-confirm-dialog";

export type ConversationItemProps = {
  conversation: PopulatedConversation;
  currentUserId?: string;
  isActive: boolean;
  onSelect: (conversationId: string) => void;
  isArchived?: boolean;
  tabIndex?: number;
  registerRef?: (conversationId: string, el: HTMLButtonElement | null) => void;
  onKeyDown?: (
    conversationId: string,
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => void;
  onFocus?: (conversationId: string) => void;
};

function PreviewTickIcon({ status }: { status: PreviewTickStatus }) {
  switch (status) {
    case "sending":
      return (
        <Loader2
          className="h-3 w-3 shrink-0 animate-spin text-muted-foreground motion-reduce:animate-none"
          aria-label="Sending"
        />
      );
    case "error":
      return (
        <AlertCircle
          className="h-3 w-3 shrink-0 text-destructive"
          aria-label="Failed to send"
        />
      );
    case "sent":
      return (
        <Check
          className="h-3.5 w-3.5 shrink-0 text-tick-sent"
          aria-label="Sent"
        />
      );
    case "read":
      return (
        <CheckCheck
          className="h-3.5 w-3.5 shrink-0 text-tick-read"
          aria-label="Read"
        />
      );
    default:
      return null;
  }
}

function PreviewAttachmentIcon({ kind }: { kind: AttachmentKind | null }) {
  switch (kind) {
    case "image":
      return <ImageIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />;
    case "video":
      return <Video className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />;
    case "audio":
      return <Mic className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />;
    case "file":
      return <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />;
    default:
      return null;
  }
}

function ConversationItemComponent({
  conversation,
  currentUserId,
  isActive,
  onSelect,
  isArchived = false,
  tabIndex,
  registerRef,
  onKeyDown,
  onFocus,
}: ConversationItemProps) {
  const buttonRef = useCallback(
    (el: HTMLButtonElement | null) => {
      registerRef?.(conversation._id, el);
    },
    [conversation._id, registerRef]
  );

  const handleClick = useCallback(() => {
    onSelect(conversation._id);
  }, [conversation._id, onSelect]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      onKeyDown?.(conversation._id, event);
    },
    [conversation._id, onKeyDown]
  );

  const handleFocus = useCallback(() => {
    onFocus?.(conversation._id);
  }, [conversation._id, onFocus]);
  const otherUser = getOtherParticipant(conversation.participants, currentUserId);
  const showOnline = usePresenceStore(
    (s) => !conversation.isGroup && !!otherUser && s.onlineUserIds.has(otherUser._id)
  );
  const isTyping = usePresenceStore((s) => {
    const typingRecord = s.typingByConversation[conversation._id];
    if (!typingRecord) return false;
    return Object.keys(typingRecord).some(
      (uid) => uid !== currentUserId && typingRecord[uid]
    );
  });
  const isMuted = useChatStore((s) =>
    s.mutedConversationIds.includes(conversation._id)
  );
  const latestSliceMessage = useChatStore(
    (s) => s.messages[conversation._id]?.messages.at(-1)
  );

  const { markAsRead, toggleMute, toggleArchive } =
    useConversationActions();
  const { requestDelete, requestLeave, confirmDialogProps } =
    useConversationConfirm({
      conversation,
      currentUserId,
    });

  const title = getConversationTitle(conversation, currentUserId);
  const admins = (conversation.admin ?? []).filter(Boolean);
  const isCurrentUserAdmin = admins.some((a) => a?._id === currentUserId);
  const isOnlyAdmin =
    conversation.isGroup && isCurrentUserAdmin && admins.length <= 1;
  const preview = getConversationPreviewMeta(
    conversation,
    currentUserId,
    latestSliceMessage
  );
  const time = formatConversationTime(conversation.lastMessage?.createdAt);
  const unreadCount = conversation.unreadCount ?? 0;
  const hasUnread = unreadCount > 0;

  const handleMarkAsRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    markAsRead(conversation._id);
  };

  const handleMuteToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleMute(conversation._id);
  };

  const handleArchiveToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await toggleArchive(conversation._id, isArchived);
  };

  const handleLeave = (e: React.MouseEvent) => {
    e.stopPropagation();
    requestLeave();
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    requestDelete();
  };

  return (
    <>
      <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          ref={buttonRef}
          type="button"
          tabIndex={tabIndex}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          aria-current={isActive ? "true" : undefined}
          className={cn(
            "relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none",
            isActive
              ? "bg-row-selected ring-1 ring-row-selected-border before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:bg-primary"
              : "hover:bg-row-hover"
          )}
        >
          <UserAvatar
            user={conversation.isGroup ? undefined : otherUser}
            seed={conversation.isGroup ? conversation._id : undefined}
            avatar={conversation.isGroup ? conversation.groupAvatar : undefined}
            name={conversation.isGroup ? title : undefined}
            isOnline={!conversation.isGroup && showOnline}
            size="lg"
            badge={
              conversation.isGroup ? (
                <span className="absolute -right-0.5 -bottom-0.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-sidebar bg-muted">
                  <Users className="h-2.5 w-2.5 text-muted-foreground" />
                </span>
              ) : undefined
            }
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <p
                  className={cn(
                    "font-heading truncate text-sm text-foreground",
                    hasUnread ? "font-bold" : "font-medium"
                  )}
                >
                  {title}
                </p>
                {isMuted && (
                  <BellOff
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-label="Muted"
                    role="img"
                  />
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {isArchived && (
                  <Archive
                    className="h-3 w-3 shrink-0 text-muted-foreground"
                    aria-label="Archived"
                    role="img"
                  />
                )}
                {time && (
                  <span
                    className={cn(
                      "text-[11px] tabular-nums",
                      hasUnread && !isMuted
                        ? "font-semibold text-primary-text"
                        : "text-muted-foreground"
                    )}
                  >
                    {time}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-0.5 flex items-center justify-between gap-1.5">
              {isTyping ? (
                <span className="flex-1 animate-pulse truncate text-xs font-medium text-primary-text motion-reduce:animate-none">
                  typing...
                </span>
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-1">
                  <PreviewTickIcon status={preview.ownTickStatus} />
                  {preview.isDeleted ? (
                    <Ban
                      className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  ) : (
                    <PreviewAttachmentIcon kind={preview.attachmentKind} />
                  )}
                  <p
                    className={cn(
                      "min-w-0 flex-1 truncate text-xs",
                      preview.isDeleted || preview.isEmpty ? "italic" : "",
                      hasUnread
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    {preview.senderPrefix}
                    {preview.text}
                  </p>
                </div>
              )}

              {hasUnread && (
                <span
                  aria-label={
                    isMuted
                      ? `${unreadCount} unread messages (muted)`
                      : `${unreadCount} unread messages`
                  }
                  className={cn(
                    "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums select-none",
                    isMuted
                      ? "bg-unread-muted-badge text-unread-muted-badge-foreground"
                      : "bg-unread-badge text-unread-badge-foreground"
                  )}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </div>
          </div>
        </button>
      </ContextMenuTrigger>

      <ContextMenuContent className="w-56">
        {hasUnread && (
          <ContextMenuItem onClick={handleMarkAsRead}>
            <CheckCheck className="mr-2 h-4 w-4" />
            <span>Mark as read</span>
          </ContextMenuItem>
        )}
        <ContextMenuItem onClick={handleMuteToggle}>
          {isMuted ? (
            <>
              <Bell className="mr-2 h-4 w-4" />
              <span>Unmute notifications</span>
            </>
          ) : (
            <>
              <BellOff className="mr-2 h-4 w-4" />
              <span>Mute notifications</span>
            </>
          )}
        </ContextMenuItem>
        <ContextMenuItem onClick={handleArchiveToggle}>
          {isArchived ? (
            <>
              <ArchiveRestore className="mr-2 h-4 w-4" />
              <span>Unarchive chat</span>
            </>
          ) : (
            <>
              <Archive className="mr-2 h-4 w-4" />
              <span>Archive chat</span>
            </>
          )}
        </ContextMenuItem>
        <ContextMenuSeparator />
        {conversation.isGroup ? (
          <>
            {!isOnlyAdmin && (
              <ContextMenuItem variant="destructive" onClick={handleLeave}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>Leave group</span>
              </ContextMenuItem>
            )}
            {isCurrentUserAdmin && (
              <ContextMenuItem variant="destructive" onClick={handleDelete}>
                <Trash2 className="mr-2 h-4 w-4" />
                <span>Delete group</span>
              </ContextMenuItem>
            )}
          </>
        ) : (
          <ContextMenuItem variant="destructive" onClick={handleDelete}>
            <Trash2 className="mr-2 h-4 w-4" />
            <span>Delete chat</span>
          </ContextMenuItem>
        )}
      </ContextMenuContent>
      </ContextMenu>

      <ConversationConfirmDialog {...confirmDialogProps} />
    </>
  );
}

export const ConversationItem = memo(ConversationItemComponent);
ConversationItem.displayName = "ConversationItem";
