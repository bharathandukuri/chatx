import { useMemo, useRef, useState } from "react";
import { MessageSquarePlus, Search, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/UserAvatar";
import { computeConversationFilterCounts } from "@/lib/conversation-list-utils";
import { cn } from "@/lib/utils";
import { AccountMenu } from "@/pages/dashboard/components/account-menu";
import { ConversationList } from "@/pages/dashboard/conversation-list";
import { useChatStore } from "@/store/chat";
import type { ConversationFilter, PublicUser } from "@/types/chat";

type ChatsPanelProps = {
  currentUserId?: string;
  currentUser?: PublicUser | null;
  onLogout?: () => void;
  filter: ConversationFilter;
  setFilter?: (filter: ConversationFilter) => void;
  setNewGroupOpen: (open: boolean) => void;
  setNewDmOpen: (open: boolean) => void;
  onSelectConversation?: (conversationId: string) => void;
};

const FILTER_OPTIONS: { id: ConversationFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "dm", label: "DMs" },
  { id: "groups", label: "Groups" },
  { id: "archived", label: "Archived" },
];

const PANEL_TITLES: Record<ConversationFilter, string> = {
  all: "Messages",
  unread: "Unread",
  dm: "Direct Messages",
  groups: "Groups",
  archived: "Archived",
};

export function ChatsPanel({
  currentUserId,
  currentUser = null,
  onLogout,
  filter,
  setFilter,
  setNewDmOpen,
  setNewGroupOpen,
  onSelectConversation,
}: ChatsPanelProps) {
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const conversations = useChatStore((state) => state.conversations);

  const counts = useMemo(
    () => computeConversationFilterCounts(conversations, currentUserId),
    [conversations, currentUserId]
  );

  const handleClearSearch = () => {
    setQuery("");
    searchInputRef.current?.focus();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-2.5 border-b border-border bg-sidebar px-3.5 pt-3.5 pb-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-heading truncate text-lg font-bold tracking-tight text-foreground">
            {PANEL_TITLES[filter]}
          </h1>
          <div className="flex shrink-0 items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="New message"
                  onClick={() => setNewDmOpen(true)}
                  className="h-9 w-9 rounded-lg text-muted-foreground hover:bg-row-hover hover:text-foreground md:h-8 md:w-8"
                >
                  <MessageSquarePlus className="size-4.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>New message</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Create group"
                  onClick={() => setNewGroupOpen(true)}
                  className="h-9 w-9 rounded-lg text-muted-foreground hover:bg-row-hover hover:text-foreground md:h-8 md:w-8"
                >
                  <Users className="size-4.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Create group</TooltipContent>
            </Tooltip>

            <AccountMenu
              variant="mobile"
              currentUser={currentUser}
              onLogout={onLogout}
              trigger={
                <button
                  type="button"
                  aria-label="Account menu"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:hidden"
                >
                  <UserAvatar
                    user={currentUser}
                    size="sm"
                    isOnline
                    className="ring-1 ring-border"
                  />
                </button>
              }
            />
          </div>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            ref={searchInputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats or @username..."
            aria-label="Search conversations"
            className="h-9 pr-8 pl-9"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filter conversations"
          className="flex flex-wrap items-center gap-1"
        >
          {FILTER_OPTIONS.map(({ id, label }) => {
            const count = counts[id];
            const isSelected = filter === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setFilter?.(id)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "bg-muted/80 text-muted-foreground hover:bg-row-hover hover:text-foreground"
                )}
              >
                <span>{label}</span>
                {count > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1 text-[10px] font-semibold tabular-nums",
                      isSelected
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-background/80 text-foreground/80"
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <ConversationList
        currentUserId={currentUserId}
        searchQuery={query}
        filter={filter}
        onSelectConversation={onSelectConversation}
        onClearSearch={handleClearSearch}
        onResetFilter={() => setFilter?.("all")}
        onStartDm={() => setNewDmOpen(true)}
        onCreateGroup={() => setNewGroupOpen(true)}
      />
    </div>
  );
}
