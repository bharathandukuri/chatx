import { Archive, ArchiveRestore, CheckCircle2, Trash2, Users } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useConversationActions } from "@/hooks/use-conversation-actions";
import {
  formatConversationTime,
  getConversationPreview,
  getConversationTitle,
  getOtherParticipant,
} from "@/lib/chat-utils";
import { cn } from "@/lib/utils";
import { usePresenceStore } from "@/store/presence";
import type { PopulatedConversation } from "@/types/chat";

export type ConversationItemProps = {
  conversation: PopulatedConversation;
  currentUserId?: string;
  isActive: boolean;
  onSelect: () => void;
  isArchived?: boolean;
};

export function ConversationItem({
  conversation,
  currentUserId,
  isActive,
  onSelect,
  isArchived = false,
}: ConversationItemProps) {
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

  const { markAsRead, toggleArchive, removeConversation } =
    useConversationActions();

  const title = getConversationTitle(conversation, currentUserId);
  const preview = getConversationPreview(conversation, currentUserId);
  const time = formatConversationTime(conversation.lastMessage?.createdAt);

  const handleMarkAsRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    markAsRead(conversation._id);
  };

  const handleArchiveToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await toggleArchive(conversation._id, isArchived);
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await removeConversation(conversation._id);
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          onClick={onSelect}
          className={cn(
            "relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-left transition-all",
            isActive
              ? "rounded-l-none border-l-4 border-l-primary bg-primary/10 dark:bg-primary/15"
              : "border-l-4 border-l-transparent hover:bg-muted/60"
          )}
        >
          <UserAvatar
            user={conversation.isGroup ? undefined : otherUser}
            avatar={conversation.isGroup ? conversation.groupAvatar : undefined}
            name={conversation.isGroup ? title : undefined}
            isOnline={!conversation.isGroup && showOnline}
            size="lg"
            fallbackClassName="bg-linear-to-br from-primary/20 to-primary/5 font-semibold text-primary"
            badge={
              conversation.isGroup ? (
                <span className="absolute -right-0.5 -bottom-0.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card bg-muted">
                  <Users className="h-2.5 w-2.5 text-muted-foreground" />
                </span>
              ) : undefined
            }
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold">{title}</p>
              <div className="flex shrink-0 items-center gap-1.5">
                {time && (
                  <span
                    className={cn(
                      "text-[11px]",
                      conversation.unreadCount && conversation.unreadCount > 0
                        ? "font-medium text-emerald-500"
                        : "text-muted-foreground"
                    )}
                  >
                    {time}
                  </span>
                )}
              </div>
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-1">
              {isTyping ? (
                <span className="flex-1 animate-pulse truncate text-xs font-semibold text-emerald-500 dark:text-emerald-400">
                  typing...
                </span>
              ) : (
                <p
                  className={cn(
                    "flex-1 truncate text-xs",
                    conversation.unreadCount && conversation.unreadCount > 0
                      ? "font-semibold text-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {preview}
                </p>
              )}
              {conversation.unreadCount && conversation.unreadCount > 0 ? (
                <span className="flex h-5 min-w-5 shrink-0 animate-in items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-emerald-950 duration-200 select-none scale-in">
                  {conversation.unreadCount}
                </span>
              ) : null}
            </div>
          </div>
        </button>
      </ContextMenuTrigger>

      <ContextMenuContent className="w-56">
        <ContextMenuItem onClick={handleMarkAsRead}>
          <CheckCircle2 className="mr-2 h-4 w-4" />
          <span>Mark as read</span>
        </ContextMenuItem>
        <ContextMenuItem onClick={handleArchiveToggle}>
          {isArchived ? (
            <>
              <ArchiveRestore className="mr-2 h-4 w-4" />
              <span>Unarchive Chat</span>
            </>
          ) : (
            <>
              <Archive className="mr-2 h-4 w-4" />
              <span>Archive Chat</span>
            </>
          )}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onClick={handleDelete}>
          <Trash2 className="mr-2 h-4 w-4" />
          <span>Delete Chat</span>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
