import { MessageSquare, Settings, Users, User, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getAvatarUrl } from "@/lib/chat-utils";
import type { PublicUser } from "@/types/chat";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChatStore } from "@/store/chat";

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
};

export function AppNav({
  filter,
  setFilter,
  className,
  variant = "sidebar",
  currentUser,
  onSettingsClick,
  onLogout,
}: AppNavProps) {
  const currentUserId = currentUser?._id ?? "";

  const dmUnreadCount = useChatStore((s) =>
    s.conversations.reduce(
      (sum, c) =>
        !c.isGroup && !c.archivedBy?.includes(currentUserId)
          ? sum + (c.unreadCount ?? 0)
          : sum,
      0
    )
  );

  const groupUnreadCount = useChatStore((s) =>
    s.conversations.reduce(
      (sum, c) =>
        c.isGroup && !c.archivedBy?.includes(currentUserId)
          ? sum + (c.unreadCount ?? 0)
          : sum,
      0
    )
  );

  const navItems: {
    id: AppNavAction;
    label: string;
    icon: typeof MessageSquare;
    filterValue?: ConversationFilter;
    unreadCount?: number;
    onClick: () => void;
  }[] = [
    {
      id: "chats",
      label: "Chats",
      icon: MessageSquare,
      filterValue: "dm",
      unreadCount: dmUnreadCount,
      onClick: () => {
        setFilter("dm");
      },
    },
    {
      id: "groups",
      label: "Groups",
      icon: Users,
      filterValue: "groups",
      unreadCount: groupUnreadCount,
      onClick: () => {
        setFilter("groups");
      },
    },
  ];

  if (variant === "bottom") {
    return (
      <nav
        className={cn(
          "flex h-16 shrink-0 items-center justify-around border-t border-border/60 bg-card/95 px-2 backdrop-blur-md md:hidden",
          className
        )}
        style={{ paddingBottom: "max(0px, env(safe-area-inset-bottom))" }}
      >
        {navItems.map(({ id, label, icon: Icon, onClick, filterValue, unreadCount }) => (
          <button
            key={id}
            type="button"
            onClick={() => onClick()}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground active:scale-95",
              filter === filterValue ? "bg-background text-foreground" : null
            )}
          >
            <div className="relative">
              <Icon className="h-5 w-5" />
              {(unreadCount ?? 0) > 0 && (
                <span className="absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-emerald-500 px-0.5 text-[8px] font-bold text-white">
                  {unreadCount! > 99 ? '99+' : unreadCount}
                </span>
              )}
            </div>
            <span className="truncate text-[10px] font-medium">{label}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={onSettingsClick}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground active:scale-95"
        >
          <Settings className="h-5 w-5" />
          <span className="truncate text-[10px] font-medium">Settings</span>
        </button>
      </nav>
    );
  }

  return (
    <nav
      className={cn(
        "hidden w-18 shrink-0 flex-col border-r border-border/50 bg-card/30 py-4 md:flex",
        className
      )}
    >
      <div className="flex flex-col items-center gap-2">
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-lg shadow-primary/25">
          <MessageSquare className="h-5 w-5 text-primary-foreground" />
        </div>

        {navItems.map(({ id, label, icon: Icon, onClick, filterValue, unreadCount }) => (
          <Tooltip key={id}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-11 w-11 rounded-xl text-muted-foreground hover:bg-primary/10 hover:text-primary",
                  filter === filterValue ? "bg-primary/10 text-primary" : null
                )}
                onClick={() => onClick()}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {(unreadCount ?? 0) > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-0.5 text-[9px] font-bold text-white">
                      {unreadCount! > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </div>
                <span className="sr-only">{label}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>

      <div className="mt-auto flex flex-col items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 rounded-xl text-muted-foreground hover:bg-primary/10 hover:text-primary"
              onClick={onSettingsClick}
            >
              <Settings className="h-5 w-5" />
              <span className="sr-only">Settings</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Settings</TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="rounded-full transition-transform hover:scale-105 focus:outline-none">
              <Avatar className="h-10 w-10 border border-border">
                <AvatarImage src={getAvatarUrl(currentUser?.avatar)} />
                <AvatarFallback>
                  {currentUser?.name?.[0] ?? <User className="h-4 w-4" />}
                </AvatarFallback>
              </Avatar>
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
