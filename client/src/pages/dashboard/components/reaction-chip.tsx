import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useModalFocusTrap } from "@/hooks/use-focus-trap";
import { useIsMobile } from "@/hooks/use-mobile";
import { DELETED_USER_NAME } from "@/lib/chat-utils";
import {
  getEmojiAccessibleLabel,
  type ReactionChipSummary,
} from "@/lib/reaction-utils";
import { cn } from "@/lib/utils";

type ReactionChipProps = {
  summary: ReactionChipSummary;
  isOwn: boolean;
  onToggleOwnReaction: (emoji: string) => void;
};

type ReactionDetailsBodyProps = {
  summary: ReactionChipSummary;
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onRemoveOwnReaction: (emoji: string) => void;
  isMobile: boolean;
};

function ReactionDetailsBody({
  summary,
  activeTabId,
  onSelectTab,
  onRemoveOwnReaction,
  isMobile,
}: ReactionDetailsBodyProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const resolvedTab = useMemo(
    () =>
      summary.tabs.find((t) => t.id === activeTabId) ?? summary.tabs[0] ?? null,
    [summary.tabs, activeTabId]
  );

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    const count = summary.tabs.length;
    if (count === 0) return;

    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (idx + 1) % count;
    else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + count) % count;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = count - 1;

    if (nextIdx !== null) {
      event.preventDefault();
      event.stopPropagation();
      const targetTab = summary.tabs[nextIdx];
      if (targetTab) {
        onSelectTab(targetTab.id);
        tabRefs.current[nextIdx]?.focus();
      }
    }
  };

  if (!resolvedTab) return null;

  return (
    <div className="flex flex-col">
      <div
        role="tablist"
        aria-label="Filter reactions by emoji"
        className="scrollbar-thin flex items-center gap-1 overflow-x-auto border-b border-border px-3 py-2"
      >
        {summary.tabs.map((tab, idx) => {
          const isSelected = tab.id === resolvedTab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={tab.accessibleLabel}
              onClick={() => onSelectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                isMobile ? "min-h-11" : "min-h-8",
                isSelected
                  ? "bg-row-selected font-semibold text-primary-text ring-1 ring-row-selected-border"
                  : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
              )}
            >
              <span>{tab.label}</span>
              <span>{tab.count}</span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        aria-label={resolvedTab.accessibleLabel}
        className="scrollbar-thin max-h-64 overflow-y-auto p-1.5"
      >
        {resolvedTab.entries.map((entry) => {
          const isDeletedUser = !entry.user || entry.name === DELETED_USER_NAME;
          const entryEmojiLabel = getEmojiAccessibleLabel(entry.emoji);
          if (entry.isOwn) {
            return (
              <button
                key={entry.key}
                type="button"
                onClick={() => onRemoveOwnReaction(entry.emoji)}
                aria-label={`${entry.name}, reacted with ${entryEmojiLabel}. Tap to remove`}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors outline-none hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <UserAvatar user={entry.user} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {entry.name}
                    </p>
                    <p className="text-[11px] font-medium text-primary-text">
                      Tap to remove
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-lg leading-none" aria-hidden="true">
                  {entry.emoji}
                </span>
              </button>
            );
          }

          return (
            <div
              key={entry.key}
              className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-2.5 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar user={entry.user} size="sm" />
                <span
                  className={cn(
                    "truncate text-sm font-medium text-foreground",
                    isDeletedUser && "italic text-muted-foreground"
                  )}
                >
                  {entry.name}
                </span>
                <span className="sr-only">{`, reacted with ${entryEmojiLabel}`}</span>
              </div>
              <span className="shrink-0 text-lg leading-none" aria-hidden="true">
                {entry.emoji}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Messenger-style single reaction pill overlapping the bubble bottom edge,
 * opening a focus-trapped Popover on desktop and Bottom Sheet on mobile to
 * inspect voters by emoji tab or remove your own reaction.
 */
export function ReactionChip({
  summary,
  isOwn,
  onToggleOwnReaction,
}: ReactionChipProps) {
  const isMobile = useIsMobile();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [activeTabId, setActiveTabId] = useState("all");
  const [lastActiveSummary, setLastActiveSummary] =
    useState<ReactionChipSummary>(summary);
  const [exitingSummary, setExitingSummary] =
    useState<ReactionChipSummary | null>(null);
  const chipButtonRef = useRef<HTMLButtonElement | null>(null);
  const detailsContainerRef = useRef<HTMLDivElement | null>(null);

  if (summary !== lastActiveSummary) {
    const prev = lastActiveSummary;
    setLastActiveSummary(summary);
    if (prev.totalCount > 0 && summary.totalCount === 0) {
      setDetailsOpen(false);
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      setExitingSummary(reducedMotion ? null : prev);
    } else if (summary.totalCount > 0 && exitingSummary) {
      setExitingSummary(null);
    }
  }

  useEffect(() => {
    if (!exitingSummary) return;
    const timer = setTimeout(() => {
      setExitingSummary(null);
    }, 130);
    return () => clearTimeout(timer);
  }, [exitingSummary]);

  const effectiveOpen = detailsOpen && summary.totalCount > 0;

  useModalFocusTrap({
    active: effectiveOpen,
    containerRef: detailsContainerRef,
    restoreFocusRef: chipButtonRef,
    onClose: () => setDetailsOpen(false),
  });

  const displaySummary = summary.totalCount > 0 ? summary : exitingSummary;
  const isExiting = summary.totalCount === 0 && Boolean(exitingSummary);

  if (!displaySummary) return null;

  const hasOwnReacted = Boolean(displaySummary.ownEmoji);

  const chipButton = (
    <button
      ref={chipButtonRef}
      type="button"
      aria-label={displaySummary.ariaLabel}
      aria-expanded={effectiveOpen}
      onClick={() => {
        if (!isExiting) {
          setActiveTabId("all");
          setDetailsOpen((prev) => !prev);
        }
      }}
      className={cn(
        "reaction-chip-pop-in relative inline-flex min-h-6 cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-xs shadow-sm transition-colors outline-none select-none after:absolute after:-inset-x-1 after:-inset-y-2 after:content-[''] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:after:hidden",
        hasOwnReacted
          ? "border-[var(--reaction-chip-own-border)] bg-[var(--reaction-chip-own-bg)] font-semibold text-[var(--reaction-chip-own-foreground)]"
          : "border-[var(--reaction-chip-border)] bg-[var(--reaction-chip-bg)] text-[var(--reaction-chip-foreground)] hover:bg-row-hover",
        isExiting && "reaction-chip-pop-out pointer-events-none"
      )}
    >
      {displaySummary.topEmojis.map((emoji) => (
        <span
          key={emoji}
          aria-hidden="true"
          className="reaction-emoji-pop text-[13px] leading-none"
        >
          {emoji}
        </span>
      ))}
      {displaySummary.showCount && (
        <span
          aria-hidden="true"
          className="pl-0.5 text-[11px] leading-none font-semibold tabular-nums"
        >
          {displaySummary.totalCount}
        </span>
      )}
    </button>
  );

  return (
    <div
      className={cn(
        "relative z-[2] -mt-2.5 mb-1.5 flex",
        isOwn ? "justify-end pr-2.5" : "justify-start pl-2.5"
      )}
    >
      {!isMobile ? (
        <Popover
          open={effectiveOpen}
          onOpenChange={(open) => {
            if (open) setActiveTabId("all");
            setDetailsOpen(open);
          }}
        >
          <PopoverTrigger asChild>{chipButton}</PopoverTrigger>
          <PopoverContent
            ref={detailsContainerRef}
            side="top"
            align={isOwn ? "end" : "start"}
            sideOffset={8}
            collisionPadding={{ top: 72, left: 12, right: 12, bottom: 16 }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              chipButtonRef.current?.focus();
            }}
            aria-label="Message reactions"
            role="dialog"
            className="w-[min(21rem,calc(100vw-24px))] rounded-2xl p-0 shadow-lg"
          >
            <ReactionDetailsBody
              summary={displaySummary}
              activeTabId={activeTabId}
              onSelectTab={setActiveTabId}
              onRemoveOwnReaction={(emoji) => {
                setDetailsOpen(false);
                onToggleOwnReaction(emoji);
              }}
              isMobile={false}
            />
          </PopoverContent>
        </Popover>
      ) : (
        <>
          {chipButton}
          {effectiveOpen && (
            <Sheet open={effectiveOpen} onOpenChange={setDetailsOpen}>
              <SheetContent
                ref={detailsContainerRef}
                side="bottom"
                showCloseButton={false}
                aria-label="Message reactions"
                className="rounded-t-3xl border-t border-border bg-popover p-0 pb-[max(1rem,env(safe-area-inset-bottom))]"
              >
                <SheetHeader className="flex-row items-center justify-between border-b border-border px-4 py-2 text-left">
                  <SheetTitle className="text-sm font-semibold">
                    Reactions
                  </SheetTitle>
                  <SheetClose asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Close"
                      className="h-11 w-11 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      <span className="sr-only">Close</span>
                    </Button>
                  </SheetClose>
                  <SheetDescription className="sr-only">
                    People who reacted to this message.
                  </SheetDescription>
                </SheetHeader>
                <ReactionDetailsBody
                  summary={displaySummary}
                  activeTabId={activeTabId}
                  onSelectTab={setActiveTabId}
                  onRemoveOwnReaction={(emoji) => {
                    setDetailsOpen(false);
                    onToggleOwnReaction(emoji);
                  }}
                  isMobile
                />
              </SheetContent>
            </Sheet>
          )}
        </>
      )}
    </div>
  );
}
