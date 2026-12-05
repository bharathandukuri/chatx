import { useState } from "react";
import { PlusIcon, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ConversationList } from "@/pages/dashboard/conversation-list";
import type { ConversationFilter } from "@/types/chat";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type ChatsPanelProps = {
  currentUserId?: string;
  filter: ConversationFilter;
  setFilter?: (filter: ConversationFilter) => void;
  setNewGroupOpen: (open: boolean) => void;
  setNewDmOpen: (open: boolean) => void;
  onSelectConversation?: (conversationId: string) => void;
};

export function ChatsPanel({
  currentUserId,
  filter,
  setFilter,
  setNewDmOpen,
  setNewGroupOpen,
  onSelectConversation,
}: ChatsPanelProps) {
  const [query, setQuery] = useState("");
  void setFilter;

  const title = filter === "groups" ? "Groups" : "Chats";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-3 border-b border-border/50 bg-card/20 px-4 py-4">
        <div className="flex flex-row items-center justify-between">
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={filter === "groups" ? "Create group" : "New message"}
                onClick={() => {
                  if (filter === "groups") {
                    setNewGroupOpen(true);
                  } else {
                    setNewDmOpen(true);
                  }
                }}
              >
                <PlusIcon className="size-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {filter === "groups" ? "New group" : "New message"}
            </TooltipContent>
          </Tooltip>
        </div>

        <div className="relative">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations..."
            className="h-9 pl-9"
          />
        </div>
      </div>

      <ConversationList
        currentUserId={currentUserId}
        searchQuery={query}
        filter={filter}
        onSelectConversation={onSelectConversation}
      />
    </div>
  );
}
