import { useMemo, useState } from "react";
import { Archive, ArrowLeft, MessageCircle } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import {
  getConversationPreview,
  getConversationTitle,
} from "@/lib/chat-utils";
import { useChatStore } from "@/store/chat";
import type { ConversationFilter } from "@/types/chat";
import { ConversationItem } from "./components/conversation-item";

type ConversationListProps = {
  currentUserId?: string;
  searchQuery?: string;
  filter: ConversationFilter;
  onSelectConversation?: (conversationId: string) => void;
};

export function ConversationList({
  currentUserId,
  searchQuery = "",
  filter,
  onSelectConversation,
}: ConversationListProps) {
  const conversations = useChatStore((state) => state.conversations);
  const isLoading = useChatStore((state) => state.isLoadingConversations);
  const activeId = useChatStore((state) => state.activeConversationId);
  const setActiveConversation = useChatStore(
    (state) => state.setActiveConversation
  );

  const [archivedForFilter, setArchivedForFilter] =
    useState<ConversationFilter | null>(null);
  const showArchived = archivedForFilter === filter;

  const archivedCount = useMemo(() => {
    return conversations.filter((c) => {
      const isArchived = c.archivedBy?.includes(currentUserId ?? "");
      if (!isArchived) return false;
      if (filter === "dm") return !c.isGroup;
      if (filter === "groups") return c.isGroup;
      return true;
    }).length;
  }, [conversations, currentUserId, filter]);

  const filtered = useMemo(() => {
    let list = conversations;

    if (filter === "dm") {
      list = list.filter((c) => !c.isGroup);
    } else if (filter === "groups") {
      list = list.filter((c) => c.isGroup);
    }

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
      {showArchived && (
        <div className="px-3 pt-2">
          <button
            onClick={() => setArchivedForFilter(null)}
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-all hover:bg-muted/80 hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Chats</span>
          </button>
        </div>
      )}

      {!showArchived && archivedCount > 0 && (
        <div className="px-2 pt-2 pb-1">
          <button
            onClick={() => setArchivedForFilter(filter)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-emerald-600 transition-all hover:bg-muted/50 dark:text-emerald-500"
          >
            <Archive className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-500" />
            <span className="flex-1">Archived Chats</span>
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 px-1 text-[10px] font-bold text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
              {archivedCount}
            </span>
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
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
                onSelect={() => {
                  if (onSelectConversation) {
                    onSelectConversation(conversation._id);
                  } else {
                    setActiveConversation(conversation._id);
                  }
                }}
                isArchived={conversation.archivedBy?.includes(
                  currentUserId ?? ""
                )}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
