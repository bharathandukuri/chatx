import { LogOut, MessageSquare, Settings, User, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/UserAvatar";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat";
import type { PopulatedConversation, PublicUser } from "@/types/chat";

export type AppNavAction =
  | "chats"
  | "groups"
  | "new-dm"
  | "new-group"
  | "settings";

export type ConversationFilter = "dm" | "groups";

type AppNavProps = {
  filter: ConversationFilter;
  setFilter: (filter: ConversationFilter) => void;
  className?: string;
  variant?: "sidebar" | "bottom";
  currentUser: PublicUser | null;
  onSettingsClick?: () => void;
  onLogout?: () => void;
  inert?: boolean;
};

function sumUnread(
  conversations: PopulatedConversation[],
  currentUserId: string,
  mutedIds: string[],
  isGroup: boolean,
  unmutedOnly: boolean
): number {
  let total = 0;
  for (const conv of conversations) {
    if (Boolean(conv.isGroup) !== isGroup) continue;
    if (conv.archivedBy?.includes(currentUserId)) continue;
    if (unmutedOnly && mutedIds.includes(conv._id)) continue;
    total += conv.unreadCount ?? 0;
  }
  return total;
}

export function AppNav({
  filter,
  setFilter,
  className,
  variant = "sidebar",
  currentUser,
  onSettingsClick,
  onLogout,
  inert = false,
}: AppNavProps) {
  const currentUserId = currentUser?._id ?? "";

  const dmUnmutedUnread = useChatStore((s) =>
    sumUnread(s.conversations, currentUserId, s.mutedConversationIds, false, true)
  );
  const dmTotalUnread = useChatStore((s) =>
    sumUnread(s.conversations, currentUserId, s.mutedConversationIds, false, false)
  );
  const groupUnmutedUnread = useChatStore((s) =>
    sumUnread(s.conversations, currentUserId, s.mutedConversationIds, true, true)
  );
  const groupTotalUnread = useChatStore((s) =>
    sumUnread(s.conversations, currentUserId, s.mutedConversationIds, true, false)
  );

  const navItems: {
    id: AppNavAction;
    label: string;
    icon: typeof MessageSquare;
    filterValue: ConversationFilter;
    badgeCount: number;
    mutedOnly: boolean;
    onClick: () => void;
  }[] = [
    {
      id: "chats",
      label: "Chats",
      icon: MessageSquare,
      filterValue: "dm",
      badgeCount: dmUnmutedUnread > 0 ? dmUnmutedUnread : dmTotalUnread,
      mutedOnly: dmUnmutedUnread === 0 && dmTotalUnread > 0,
      onClick: () => {
        setFilter("dm");
      },
    },
    {
      id: "groups",
      label: "Groups",
      icon: Users,
      filterValue: "groups",
      badgeCount: groupUnmutedUnread > 0 ? groupUnmutedUnread : groupTotalUnread,
      mutedOnly: groupUnmutedUnread === 0 && groupTotalUnread > 0,
      onClick: () => {
        setFilter("groups");
      },
    },
  ];

  if (variant === "bottom") {
    return (
      <nav
        aria-label="Primary navigation"
        inert={inert}
        aria-hidden={inert || undefined}
        className={cn(
          "z-(--z-nav) flex h-16 shrink-0 items-center justify-around gap-1 border-t border-border bg-sidebar/95 px-2 backdrop-blur-md md:hidden",
          className
        )}
        style={{ paddingBottom: "max(0px, env(safe-area-inset-bottom))" }}
      >
        {navItems.map(
          ({ id, label, icon: Icon, onClick, filterValue, badgeCount, mutedOnly }) => {
            const isActive = filter === filterValue;
            return (
              <button
                key={id}
                type="button"
                onClick={onClick}
                aria-current={isActive ? "page" : undefined}
                aria-label={
                  badgeCount > 0 ? `${label} (${badgeCount} unread)` : label
                }
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                  isActive
                    ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border"
                    : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
                )}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {badgeCount > 0 && (
                    <span
                      className={cn(
                        "absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums ring-2 ring-sidebar",
                        mutedOnly
                          ? "bg-unread-muted-badge text-unread-muted-badge-foreground"
                          : "bg-unread-badge text-unread-badge-foreground"
                      )}
                    >
                      {badgeCount > 99 ? "99+" : badgeCount}
                    </span>
                  )}
                </div>
                <span className="truncate text-[11px] font-medium">{label}</span>
              </button>
            );
          }
        )}

        <button
          type="button"
          onClick={onSettingsClick}
          className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-muted-foreground transition-colors outline-none hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <Settings className="h-5 w-5" />
          <span className="truncate text-[11px] font-medium">Settings</span>
        </button>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Primary navigation"
      inert={inert}
      aria-hidden={inert || undefined}
      className={cn(
        "z-(--z-nav) hidden shrink-0 flex-col border-r border-border bg-sidebar py-4 md:flex md:w-[68px] lg:w-18",
        className
      )}
    >
      <div className="flex flex-col items-center gap-2">
        <div
          aria-hidden="true"
          className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20 ring-1 ring-primary/20"
        >
          <MessageSquare className="h-5 w-5" />
        </div>

        {navItems.map(
          ({ id, label, icon: Icon, onClick, filterValue, badgeCount, mutedOnly }) => {
            const isActive = filter === filterValue;
            return (
              <Tooltip key={id}>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-current={isActive ? "page" : undefined}
                    aria-label={
                      badgeCount > 0 ? `${label} (${badgeCount} unread)` : label
                    }
                    className={cn(
                      "h-11 w-11 rounded-xl transition-colors motion-reduce:transition-none",
                      isActive
                        ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border hover:bg-row-selected"
                        : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
                    )}
                    onClick={onClick}
                  >
                    <div className="relative">
                      <Icon className="h-5 w-5" />
                      {badgeCount > 0 && (
                        <span
                          className={cn(
                            "absolute -top-2 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums ring-2 ring-sidebar",
                            mutedOnly
                              ? "bg-unread-muted-badge text-unread-muted-badge-foreground"
                              : "bg-unread-badge text-unread-badge-foreground"
                          )}
                        >
                          {badgeCount > 99 ? "99+" : badgeCount}
                        </span>
                      )}
                    </div>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            );
          }
        )}
      </div>

      <div className="mt-auto flex flex-col items-center gap-2.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Settings"
              className="h-11 w-11 rounded-xl text-muted-foreground hover:bg-row-hover hover:text-foreground"
              onClick={onSettingsClick}
            >
              <Settings className="h-5 w-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Settings</TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Open account menu"
              className="rounded-full transition-transform outline-none hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar motion-reduce:transition-none"
            >
              <UserAvatar
                user={currentUser}
                size="lg"
                className="border border-border"
                fallback={!currentUser?.name ? <User className="h-4 w-4" /> : undefined}
              />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" side="right" className="w-56">
            <DropdownMenuLabel className="flex flex-col">
              <span className="font-medium">{currentUser?.name ?? "User"}</span>
              <span className="text-xs text-muted-foreground">
                @{currentUser?.username}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onLogout} variant="destructive">
              <LogOut className="mr-2 size-4" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
}
