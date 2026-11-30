import { MessageCircle, Users, Archive, ArchiveRestore, Trash2, CheckCircle2, ArrowLeft } from "lucide-react";
import { usePresenceStore } from "@/store/presence";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import {
  formatConversationTime,
  getAvatarUrl,
  getConversationPreview,
  getConversationTitle,
  getInitials,
} from "@/lib/chat-utils";
import { useChatStore } from "@/store/chat";
import type { ConversationFilter, PopulatedConversation } from "@/types/chat";
import { useMemo, useState, useEffect } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  archiveConversation,
  unarchiveConversation,
  deleteConversation,
} from "@/api/methods/conversation";
import { toast } from "sonner";

type ConversationListProps = {
  currentUserId?: string;
  searchQuery?: string;
  filter: ConversationFilter;
};

export function ConversationList({
  currentUserId,
  searchQuery = "",
  filter,
}: ConversationListProps) {
  const conversations = useChatStore((state) => state.conversations);
  const isLoading = useChatStore((state) => state.isLoadingConversations);
  const activeId = useChatStore((state) => state.activeConversationId);
  const setActiveConversation = useChatStore(
    (state) => state.setActiveConversation
  );

  const [showArchived, setShowArchived] = useState(false);

  // Calculate archived count (filter-aware)
  const archivedCount = useMemo(() => {
    return conversations.filter((c) => {
      const isArchived = c.archivedBy?.includes(currentUserId ?? '');
      if (!isArchived) return false;
      if (filter === 'dm') return !c.isGroup;
      if (filter === 'groups') return c.isGroup;
      return true;
    }).length;
  }, [conversations, currentUserId, filter]);

  // Reset showArchived when filter changes
  useEffect(() => {
    setShowArchived(false);
  }, [filter]);

  const filtered = useMemo(() => {
    let list = conversations;

    // Filter by group or dm
    if (filter === "dm") {
      list = list.filter((c) => !c.isGroup);
    } else if (filter === "groups") {
      list = list.filter((c) => c.isGroup);
    }

    // Filter by archived status
    if (showArchived) {
      list = list.filter((c) => c.archivedBy?.includes(currentUserId ?? ""));
    } else {
      list = list.filter((c) => !c.archivedBy?.includes(currentUserId ?? ""));
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;

    return list.filter((conversation) => {
      const title = getConversationTitle(
        conversation,
        currentUserId
      ).toLowerCase();
      const preview = getConversationPreview(
        conversation,
        currentUserId
      ).toLowerCase();
      return title.includes(q) || preview.includes(q);
    });
  }, [conversations, filter, searchQuery, currentUserId, showArchived]);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Archive Header / Toggle Row */}
      {showArchived && (
        <div className="px-3 pt-2">
          <button
            onClick={() => setShowArchived(false)}
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted/80 hover:text-foreground transition-all"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Chats</span>
          </button>
        </div>
      )}

      {!showArchived && archivedCount > 0 && (
        <div className="px-2 pt-2 pb-1">
          <button
            onClick={() => setShowArchived(true)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all hover:bg-muted/50 text-sm font-semibold text-emerald-600 dark:text-emerald-500"
          >
            <Archive className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-500" />
            <span className="flex-1">Archived Chats</span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 px-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              {archivedCount}
            </span>
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center py-12">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
            <MessageCircle className="h-7 w-7 text-muted-foreground" />
          </div>
          <div>
            <p className="text-sm font-medium">
              {showArchived ? "No archived chats" : "No chats here"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {showArchived
                ? "Conversations you archive will appear here."
                : "Start a DM or create a group from the navigation."}
            </p>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="space-y-0.5 p-2">
            {filtered.map((conversation) => (
              <ConversationItem
                key={conversation._id}
                conversation={conversation}
                currentUserId={currentUserId}
                isActive={conversation._id === activeId}
                onSelect={() => setActiveConversation(conversation._id)}
                isArchived={conversation.archivedBy?.includes(currentUserId ?? "")}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type ConversationItemProps = {
  conversation: PopulatedConversation;
  currentUserId?: string;
  isActive: boolean;
  onSelect: () => void;
  isArchived?: boolean;
};

function ConversationItem({
  conversation,
  currentUserId,
  isActive,
  onSelect,
  isArchived = false,
}: ConversationItemProps) {
  const otherUser = conversation.participants.find(
    (p) => p._id !== currentUserId
  );
  const showOnline = usePresenceStore((s) =>
    !conversation.isGroup && !!otherUser && s.onlineUserIds.has(otherUser._id)
  );

  const title = getConversationTitle(conversation, currentUserId);
  const preview = getConversationPreview(conversation, currentUserId);
  const time = formatConversationTime(conversation.lastMessage?.createdAt);
  const avatarUrl = conversation.isGroup
    ? getAvatarUrl(conversation.groupAvatar)
    : getAvatarUrl(
        conversation.participants.find((p) => p._id !== currentUserId)?.avatar
      );

  const markConversationRead = useChatStore((s) => s.markConversationRead);
  const setConversationArchived = useChatStore(
    (s) => s.setConversationArchived
  );
  const removeConversationLocally = useChatStore((s) => s.removeConversationLocally);

  const isTyping = usePresenceStore((s) => {
    const typingRecord = s.typingByConversation[conversation._id];
    if (!typingRecord) return false;
    return Object.keys(typingRecord).some(
      (uid) => uid !== currentUserId && typingRecord[uid]
    );
  });

  const handleMarkAsRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    markConversationRead(conversation._id);
    toast.success("Conversation marked as read");
  };

  const handleArchiveToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (isArchived) {
        const res = await unarchiveConversation(conversation._id);
        setConversationArchived(
          res.data?.conversationId ?? conversation._id,
          res.data?.archived ?? false
        );
        toast.success("Conversation unarchived");
      } else {
        const res = await archiveConversation(conversation._id);
        setConversationArchived(
          res.data?.conversationId ?? conversation._id,
          res.data?.archived ?? true
        );
        toast.success("Conversation archived");
      }
    } catch {
      toast.error("Failed to update archive status");
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteConversation(conversation._id);
      removeConversationLocally(conversation._id);
      toast.success("Conversation deleted successfully");
    } catch (err) {
      toast.error("Failed to delete conversation");
    }
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <button
          type="button"
          onClick={onSelect}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all relative overflow-hidden",
            isActive
              ? "bg-primary/10 dark:bg-primary/15 border-l-4 border-l-primary rounded-l-none"
              : "hover:bg-muted/60 border-l-4 border-l-transparent"
          )}
        >
          <div className="relative shrink-0">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-linear-to-br from-primary/20 to-primary/5 text-sm font-semibold text-primary">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={title}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(title)
              )}
            </div>
            {conversation.isGroup ? (
              <span className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card bg-muted">
                <Users className="h-2.5 w-2.5 text-muted-foreground" />
              </span>
            ) : showOnline ? (
              <span className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />
            ) : null}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold">{title}</p>
              <div className="flex items-center gap-1.5 shrink-0">
                {time && (
                  <span className={cn(
                    "text-[11px]",
                    conversation.unreadCount && conversation.unreadCount > 0
                      ? "font-medium text-emerald-500"
                      : "text-muted-foreground"
                  )}>
                    {time}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between gap-1 mt-0.5">
              {isTyping ? (
                <span className="truncate text-xs flex-1 font-semibold text-emerald-500 dark:text-emerald-400 animate-pulse">
                  typing...
                </span>
              ) : (
                <p className={cn(
                  "truncate text-xs flex-1",
                  conversation.unreadCount && conversation.unreadCount > 0
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground"
                )}>
                  {preview}
                </p>
              )}
              {conversation.unreadCount && conversation.unreadCount > 0 ? (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-emerald-950 shrink-0 select-none animate-in scale-in duration-200">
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
