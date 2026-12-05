import { useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { MessageSquare, MessagesSquare, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/UserAvatar";
import { computeInboxUnreadBadge } from "@/lib/nav-utils";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat";
import type { PublicUser } from "@/types/chat";
import { AccountMenu } from "./components/account-menu";

type AppNavProps = {
  onChatsClick?: () => void;
  className?: string;
  variant?: "sidebar" | "bottom";
  currentUser: PublicUser | null;
  onSettingsClick?: () => void;
  onLogout?: () => void;
  inert?: boolean;
};

const ACTIVE_RAIL_INDICATOR_CLASS =
  "before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-r-full before:bg-primary";

/**
 * Primary navigation surface: slim icon-only rail on tablet/desktop (`md+`)
 * and bottom bar (`Chats`, `Settings`, `Account`) on mobile.
 */
export function AppNav({
  onChatsClick,
  className,
  variant = "sidebar",
  currentUser,
  onSettingsClick,
  onLogout,
  inert = false,
}: AppNavProps) {
  const { pathname } = useLocation();
  const currentUserId = currentUser?._id ?? "";

  const conversations = useChatStore((state) => state.conversations);
  const mutedConversationIds = useChatStore(
    (state) => state.mutedConversationIds
  );

  const badge = useMemo(
    () =>
      computeInboxUnreadBadge(
        conversations,
        currentUserId,
        mutedConversationIds
      ),
    [conversations, currentUserId, mutedConversationIds]
  );

  const isSettingsActive = pathname.startsWith("/settings");
  const isChatsActive = !isSettingsActive;

  if (variant === "bottom") {
    return (
      <nav
        aria-label="Main navigation"
        inert={inert}
        aria-hidden={inert || undefined}
        className={cn(
          "z-(--z-nav) flex min-h-16 shrink-0 items-center justify-around gap-1 border-t border-border bg-sidebar/95 px-2 py-1 backdrop-blur-md md:hidden",
          className
        )}
        style={{ paddingBottom: "max(0.25rem, env(safe-area-inset-bottom))" }}
      >
        <button
          type="button"
          onClick={onChatsClick}
          aria-current={isChatsActive ? "page" : undefined}
          aria-label={badge.navAriaLabel}
          className={cn(
            "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
            isChatsActive
              ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border"
              : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
          )}
        >
          <div className="relative flex h-7 w-7 items-center justify-center">
            <MessagesSquare className="h-5 w-5" aria-hidden="true" />
            {badge.count > 0 && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute -top-0.5 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] leading-none font-bold tabular-nums ring-2 ring-sidebar",
                  badge.mutedOnly
                    ? "bg-unread-muted-badge text-unread-muted-badge-foreground"
                    : "bg-unread-badge text-unread-badge-foreground"
                )}
              >
                {badge.displayText}
              </span>
            )}
          </div>
          <span className="truncate text-[11px] font-medium">Chats</span>
        </button>

        <button
          type="button"
          onClick={onSettingsClick}
          aria-current={isSettingsActive ? "page" : undefined}
          className={cn(
            "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
            isSettingsActive
              ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border"
              : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
          )}
        >
          <div className="flex h-7 w-7 items-center justify-center">
            <Settings className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="truncate text-[11px] font-medium">Settings</span>
        </button>

        <AccountMenu
          variant="mobile"
          currentUser={currentUser}
          onLogout={onLogout}
          trigger={
            <button
              type="button"
              aria-label="Account menu"
              className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-muted-foreground transition-colors outline-none hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <div className="flex h-7 w-7 items-center justify-center">
                <UserAvatar
                  user={currentUser}
                  size="sm"
                  isOnline
                  className="ring-1 ring-border"
                />
              </div>
              <span className="truncate text-[11px] font-medium">Account</span>
            </button>
          }
        />
      </nav>
    );
  }

  return (
    <nav
      aria-label="Main navigation"
      inert={inert}
      aria-hidden={inert || undefined}
      className={cn(
        "z-(--z-nav) hidden shrink-0 flex-col border-r border-border bg-sidebar py-4 md:flex md:w-[68px] lg:w-[72px]",
        className
      )}
    >
      <div className="flex w-full flex-col items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              to="/chat"
              onClick={onChatsClick}
              aria-label="ChatX home"
              className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20 ring-1 ring-primary/20 transition-colors outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar motion-reduce:transition-none"
            >
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right">ChatX</TooltipContent>
        </Tooltip>

        <div
          className={cn(
            "relative flex w-full justify-center",
            isChatsActive && ACTIVE_RAIL_INDICATOR_CLASS
          )}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-current={isChatsActive ? "page" : undefined}
                aria-label={badge.navAriaLabel}
                className={cn(
                  "h-11 w-11 rounded-xl transition-colors motion-reduce:transition-none",
                  isChatsActive
                    ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border hover:bg-row-selected"
                    : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
                )}
                onClick={onChatsClick}
              >
                <div className="relative">
                  <MessagesSquare className="h-5 w-5" aria-hidden="true" />
                  {badge.count > 0 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -top-2 -right-2.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold tabular-nums ring-2 ring-sidebar",
                        badge.mutedOnly
                          ? "bg-unread-muted-badge text-unread-muted-badge-foreground"
                          : "bg-unread-badge text-unread-badge-foreground"
                      )}
                    >
                      {badge.displayText}
                    </span>
                  )}
                </div>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Chats</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div className="mt-auto flex w-full flex-col items-center gap-2.5">
        <div
          className={cn(
            "relative flex w-full justify-center",
            isSettingsActive && ACTIVE_RAIL_INDICATOR_CLASS
          )}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Settings"
                aria-current={isSettingsActive ? "page" : undefined}
                className={cn(
                  "h-11 w-11 rounded-xl transition-colors motion-reduce:transition-none",
                  isSettingsActive
                    ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border hover:bg-row-selected"
                    : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
                )}
                onClick={onSettingsClick}
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Settings</TooltipContent>
          </Tooltip>
        </div>

        <AccountMenu
          variant="desktop"
          currentUser={currentUser}
          onLogout={onLogout}
          trigger={
            <button
              type="button"
              aria-label="Account menu"
              className="flex h-11 w-11 items-center justify-center rounded-full transition-colors outline-none hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar motion-reduce:transition-none"
            >
              <UserAvatar
                user={currentUser}
                size="lg"
                isOnline
                className="ring-1 ring-border"
              />
            </button>
          }
        />
      </div>
    </nav>
  );
}
