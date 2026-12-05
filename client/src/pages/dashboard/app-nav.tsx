import { useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { MessageSquare, MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/UserAvatar";
import {
  computeInboxUnreadBadge,
  formatInboxDocumentTitle,
} from "@/lib/nav-utils";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat";
import type { PublicUser } from "@/types/chat";
import { AccountMenu } from "./components/account-menu";

type AppNavProps = {
  onChatsClick?: () => void;
  className?: string;
  currentUser: PublicUser | null;
  onLogout?: () => void;
  inert?: boolean;
};

const ACTIVE_RAIL_INDICATOR_CLASS =
  "before:pointer-events-none before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-r-full before:bg-primary";

/**
 * Primary navigation rail for tablet/desktop (`md+`) containing the brand tile,
 * unified Chats trigger, and bottom Account menu trigger (active on `/settings`),
 * while keeping the browser document title synced with inbox unread counts.
 */
export function AppNav({
  onChatsClick,
  className,
  currentUser,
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

  useEffect(() => {
    document.title = formatInboxDocumentTitle(badge);
    return () => {
      document.title = "ChatX";
    };
  }, [badge]);

  const isSettingsActive = pathname.startsWith("/settings");
  const isChatsActive = !isSettingsActive;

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

      <div className="mt-auto flex w-full flex-col items-center">
        <div
          className={cn(
            "relative flex w-full justify-center",
            isSettingsActive && ACTIVE_RAIL_INDICATOR_CLASS
          )}
        >
          <AccountMenu
            variant="desktop"
            currentUser={currentUser}
            onLogout={onLogout}
            trigger={
              <button
                type="button"
                aria-label="Account menu"
                aria-current={isSettingsActive ? "page" : undefined}
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-xl transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar motion-reduce:transition-none",
                  isSettingsActive
                    ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border hover:bg-row-selected"
                    : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
                )}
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
    </nav>
  );
}
