import type { RefObject } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bell,
  BellOff,
  CheckCheck,
  Info,
  LogOut,
  MoreVertical,
  PanelRight,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/UserAvatar";
import { useConversationActions } from "@/hooks/use-conversation-actions";
import { useConversationConfirm } from "@/hooks/use-conversation-confirm";
import {
  formatLastSeen,
  getConversationTitle,
  getOtherParticipant,
} from "@/lib/chat-utils";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat";
import { usePresenceStore } from "@/store/presence";
import type { PopulatedConversation, PublicUser } from "@/types/chat";
import { ConversationConfirmDialog } from "./conversation-confirm-dialog";

type ChatHeaderProps = {
  conversation: PopulatedConversation;
  currentUser: PublicUser;
  onBack?: () => void;
  onOpenDetail: () => void;
  isDetailOpen?: boolean;
  detailPanelId?: string;
  detailTriggerRef?: RefObject<HTMLButtonElement | null>;
  useH1Heading?: boolean;
};

export function ChatHeader({
  conversation,
  currentUser,
  onBack,
  onOpenDetail,
  isDetailOpen = false,
  detailPanelId,
  detailTriggerRef,
  useH1Heading = false,
}: ChatHeaderProps) {
  const conversationId = conversation._id;
  const currentUserId = currentUser._id;
  const isDm = !conversation.isGroup;

  const otherUser = getOtherParticipant(conversation.participants, currentUserId);
  const otherUserId = otherUser?._id;

  const isOnline = usePresenceStore((s) =>
    s.onlineUserIds.has(otherUserId ?? "")
  );
  const isOtherTyping = usePresenceStore((s) => {
    const r = s.typingByConversation[conversationId];
    return r ? Object.keys(r).some((uid) => uid !== currentUserId && r[uid]) : false;
  });
  const otherLastSeen = usePresenceStore((s) =>
    otherUserId ? s.lastSeenByUser[otherUserId] : undefined
  );

  const isMuted = useChatStore((s) =>
    s.mutedConversationIds.includes(conversationId)
  );
  const { markAsRead, toggleMute, toggleArchive } =
    useConversationActions();
  const { requestDelete, requestLeave, confirmDialogProps } =
    useConversationConfirm({
      conversation,
      currentUserId,
    });

  const title = getConversationTitle(conversation, currentUserId);
  const isArchived = Boolean(conversation.archivedBy?.includes(currentUserId));
  const unreadCount = conversation.unreadCount ?? 0;

  const activeParticipants = (conversation.participants ?? []).filter(Boolean);
  const admins = (conversation.admin ?? []).filter(Boolean);
  const isCurrentUserAdmin = admins.some((a) => a?._id === currentUserId);
  const isOnlyAdmin =
    conversation.isGroup && isCurrentUserAdmin && admins.length <= 1;

  let statusLine = isDm ? "Deleted user" : `${activeParticipants.length} members`;
  if (isDm && otherUserId) {
    if (isOtherTyping) {
      statusLine = "typing...";
    } else if (isOnline) {
      statusLine = "Online";
    } else {
      statusLine = formatLastSeen(otherLastSeen || otherUser?.lastSeenAt);
    }
  } else if (conversation.isGroup && isOtherTyping) {
    statusLine = "typing...";
  }

  return (
    <>
    <header className="z-(--z-sticky) flex h-13 shrink-0 items-center justify-between gap-1.5 border-b border-border bg-sidebar/95 px-2.5 backdrop-blur-md md:h-15 md:gap-3 md:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 md:gap-2.5">
        {onBack && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Back to chats"
            className="h-8 w-8 shrink-0 rounded-lg text-muted-foreground hover:bg-row-hover hover:text-foreground md:hidden"
            onClick={onBack}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}

        <button
          type="button"
          onClick={onOpenDetail}
          aria-expanded={isDetailOpen}
          aria-controls={detailPanelId}
          aria-label={`View ${conversation.isGroup ? "group" : "contact"} info for ${title}`}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition-colors outline-none hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:gap-3"
        >
          <UserAvatar
            user={isDm ? otherUser : undefined}
            seed={conversation.isGroup ? conversation._id : undefined}
            avatar={conversation.isGroup ? conversation.groupAvatar : undefined}
            name={conversation.isGroup ? title : undefined}
            isOnline={isDm && Boolean(otherUserId) && isOnline}
            size="md"
            className="md:size-10"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {useH1Heading ? (
                <h1 className="font-heading truncate text-sm font-bold text-foreground">
                  {title}
                </h1>
              ) : (
                <h2 className="font-heading truncate text-sm font-bold text-foreground">
                  {title}
                </h2>
              )}
              {isMuted && (
                <BellOff
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                  aria-label="Notifications muted"
                  role="img"
                />
              )}
            </div>
            <p
              className={cn(
                "truncate text-xs",
                isOtherTyping
                  ? "animate-pulse font-medium text-primary-text motion-reduce:animate-none"
                  : isDm && isOnline && otherUserId
                    ? "flex items-center gap-1.5 font-medium text-foreground/85"
                    : "text-muted-foreground"
              )}
            >
              {!isOtherTyping && isDm && isOnline && otherUserId && (
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-online-dot"
                />
              )}
              <span className="truncate">{statusLine}</span>
            </p>
          </div>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 md:gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              ref={detailTriggerRef}
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onOpenDetail}
              aria-expanded={isDetailOpen}
              aria-controls={detailPanelId}
              aria-label={
                isDetailOpen ? "Hide conversation info" : "Show conversation info"
              }
              className={cn(
                "h-8 w-8 rounded-lg transition-colors motion-reduce:transition-none md:h-9 md:w-9",
                isDetailOpen
                  ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border hover:bg-row-selected"
                  : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
              )}
            >
              <PanelRight className="h-4.5 w-4.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {isDetailOpen ? "Hide details" : "Conversation info"}
          </TooltipContent>
        </Tooltip>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Conversation options"
              className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-row-hover hover:text-foreground md:h-9 md:w-9"
            >
              <MoreVertical className="h-4.5 w-4.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={onOpenDetail}>
              <Info className="mr-2 h-4 w-4" />
              <span>{conversation.isGroup ? "Group info" : "Contact info"}</span>
            </DropdownMenuItem>
            {unreadCount > 0 && (
              <DropdownMenuItem onClick={() => markAsRead(conversationId)}>
                <CheckCheck className="mr-2 h-4 w-4" />
                <span>Mark as read</span>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => toggleMute(conversationId)}>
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
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => void toggleArchive(conversationId, isArchived)}
            >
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
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            {conversation.isGroup ? (
              <>
                {!isOnlyAdmin && (
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={requestLeave}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Leave group</span>
                  </DropdownMenuItem>
                )}
                {isCurrentUserAdmin && (
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={requestDelete}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    <span>Delete group</span>
                  </DropdownMenuItem>
                )}
              </>
            ) : (
              <DropdownMenuItem
                variant="destructive"
                onClick={requestDelete}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                <span>Delete chat</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>

    <ConversationConfirmDialog {...confirmDialogProps} />
    </>
  );
}
