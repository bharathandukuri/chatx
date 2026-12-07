import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Archive,
  CheckCheck,
  MessageCircle,
  MessageSquarePlus,
  RefreshCw,
  SearchX,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  filterConversations,
  getNextRovingConversationId,
} from "@/lib/conversation-list-utils";
import { getDashboardEmptyStatePlan } from "@/lib/nav-utils";
import { useChatStore } from "@/store/chat";
import type { ConversationFilter } from "@/types/chat";
import { ConversationItem } from "./components/conversation-item";

type ConversationListProps = {
  currentUserId?: string;
  searchQuery?: string;
  filter: ConversationFilter;
  onSelectConversation?: (conversationId: string) => void;
  onClearSearch?: () => void;
  onResetFilter?: () => void;
  onStartDm?: () => void;
  onCreateGroup?: () => void;
};

function ConversationListSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading conversations"
      className="flex-1 space-y-1 p-2"
    >
      {Array.from({ length: 7 }).map((_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5"
        >
          <div className="skeleton-shimmer size-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="skeleton-shimmer h-3.5 w-2/5 rounded-full" />
              <div className="skeleton-shimmer h-2.5 w-10 rounded-full" />
            </div>
            <div className="skeleton-shimmer h-3 w-3/4 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ConversationList({
  currentUserId,
  searchQuery = "",
  filter,
  onSelectConversation,
  onClearSearch,
  onResetFilter,
  onStartDm,
  onCreateGroup,
}: ConversationListProps) {
  const conversations = useChatStore((state) => state.conversations);
  const isLoading = useChatStore((state) => state.isLoadingConversations);
  const hasLoaded = useChatStore((state) => state.hasLoadedConversations);
  const conversationsError = useChatStore((state) => state.conversationsError);
  const fetchConversations = useChatStore((state) => state.fetchConversations);
  const activeId = useChatStore((state) => state.activeConversationId);
  const setActiveConversation = useChatStore(
    (state) => state.setActiveConversation
  );
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const itemButtonRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());

  const filtered = useMemo(
    () =>
      filterConversations({
        conversations,
        currentUserId,
        filter,
        searchQuery,
      }),
    [conversations, currentUserId, filter, searchQuery]
  );

  const filteredIds = useMemo(() => filtered.map((c) => c._id), [filtered]);
  const filteredIdsRef = useRef(filteredIds);
  useEffect(() => {
    filteredIdsRef.current = filteredIds;
  }, [filteredIds]);

  const registerItemRef = useCallback(
    (conversationId: string, el: HTMLButtonElement | null) => {
      if (el) itemButtonRefs.current.set(conversationId, el);
      else itemButtonRefs.current.delete(conversationId);
    },
    []
  );

  const handleItemKeyDown = useCallback(
    (
      conversationId: string,
      event: React.KeyboardEvent<HTMLButtonElement>
    ) => {
      const nextId = getNextRovingConversationId({
        ids: filteredIdsRef.current,
        currentId: conversationId,
        key: event.key,
      });
      if (!nextId) return;
      event.preventDefault();
      setFocusedId(nextId);
      itemButtonRefs.current.get(nextId)?.focus();
    },
    []
  );

  const handleItemSelect = useCallback(
    (conversationId: string) => {
      setFocusedId(conversationId);
      if (onSelectConversation) {
        onSelectConversation(conversationId);
      } else {
        setActiveConversation(conversationId);
      }
    },
    [onSelectConversation, setActiveConversation]
  );

  const effectiveFocusedId =
    focusedId && filteredIds.includes(focusedId)
      ? focusedId
      : activeId && filteredIds.includes(activeId)
        ? activeId
        : (filteredIds[0] ?? null);

  const emptyPlan = getDashboardEmptyStatePlan({
    totalConversations: conversations.length,
    filteredCount: filtered.length,
    isLoading,
    hasLoaded,
    filter,
    searchQuery,
    isDesktop,
  });

  if (emptyPlan.listMode === "skeleton") {
    return <ConversationListSkeleton />;
  }

  if (conversationsError && conversations.length === 0) {
    return (
      <div
        role="alert"
        data-slot="conversation-list-error"
        className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive-soft text-destructive">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="font-heading text-sm font-semibold text-foreground">
            Could not load conversations
          </p>
          <p className="max-w-56 text-xs text-muted-foreground">
            {conversationsError}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void fetchConversations()}
          className="gap-1.5"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </Button>
      </div>
    );
  }

  if (emptyPlan.listMode === "desktop-no-conversations") {
    return (
      <div className="flex flex-1 items-center justify-center px-6 py-12 text-center">
        <p className="text-sm text-muted-foreground">No conversations yet.</p>
      </div>
    );
  }

  const trimmedQuery = searchQuery.trim();

  if (filtered.length === 0) {
    if (emptyPlan.listMode === "no-results" && trimmedQuery) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground shadow-2xs">
            <SearchX className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="font-heading text-sm font-semibold text-foreground">
              No results for &ldquo;{trimmedQuery}&rdquo;
            </p>
            <p className="text-xs text-muted-foreground">
              Try a different name, @handle, or keyword.
            </p>
          </div>
          {onClearSearch && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearSearch}
            >
              Clear search
            </Button>
          )}
        </div>
      );
    }

    const emptyCopy: Record<
      ConversationFilter,
      {
        title: string;
        subtitle: string;
        Icon: typeof MessageCircle;
        showAllBtn?: boolean;
        showCtas?: boolean;
      }
    > = {
      all: {
        title: "No conversations yet",
        subtitle: "Start a direct chat or create a group to begin messaging.",
        Icon: MessageCircle,
        showCtas: true,
      },
      unread: {
        title: "You're all caught up",
        subtitle: "No unread messages in your inbox.",
        Icon: CheckCheck,
        showAllBtn: true,
      },
      dm: {
        title: "No direct chats yet",
        subtitle: "Find someone by name or @username to start chatting.",
        Icon: MessageCircle,
        showCtas: true,
      },
      groups: {
        title: "No groups yet",
        subtitle: "Create a group to collaborate with multiple people.",
        Icon: Users,
        showCtas: true,
      },
      archived: {
        title: "No archived chats",
        subtitle: "Archived conversations will appear here when you hide them.",
        Icon: Archive,
        showAllBtn: true,
      },
    };

    const meta = emptyCopy[filter];
    const EmptyIcon = meta.Icon;

    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground shadow-2xs">
          <EmptyIcon className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="font-heading text-sm font-semibold text-foreground">
            {meta.title}
          </p>
          <p className="max-w-56 text-xs text-muted-foreground">
            {meta.subtitle}
          </p>
        </div>

        {meta.showAllBtn && onResetFilter && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetFilter}
          >
            Back to all chats
          </Button>
        )}

        {meta.showCtas && (onStartDm || onCreateGroup) && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            {onStartDm && filter !== "groups" && (
              <Button
                type="button"
                size="sm"
                onClick={onStartDm}
                className="gap-1.5"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                New chat
              </Button>
            )}
            {onCreateGroup && (
              <Button
                type="button"
                variant={filter === "groups" ? "default" : "outline"}
                size="sm"
                onClick={onCreateGroup}
                className="gap-1.5"
              >
                <Users className="h-3.5 w-3.5" />
                Create group
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div role="list" aria-label="Conversations" className="space-y-0.5 p-2">
        {filtered.map((conversation) => (
          <div key={conversation._id} role="listitem">
            <ConversationItem
              conversation={conversation}
              currentUserId={currentUserId}
              isActive={conversation._id === activeId}
              tabIndex={conversation._id === effectiveFocusedId ? 0 : -1}
              registerRef={registerItemRef}
              onFocus={setFocusedId}
              onKeyDown={handleItemKeyDown}
              onSelect={handleItemSelect}
              isArchived={conversation.archivedBy?.includes(
                currentUserId ?? ""
              )}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
