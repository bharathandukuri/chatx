import { lazy, Suspense, useRef, useState } from "react";
import { ContextMenu as ContextMenuPrimitive } from "radix-ui";
import { Plus } from "lucide-react";
import {
  ContextMenuPortal,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
} from "@/components/ui/context-menu";
import {
  extractReactionUser,
  getEmojiAccessibleLabel,
  QUICK_REACTION_EMOJIS,
} from "@/lib/reaction-utils";
import { cn } from "@/lib/utils";
import type { MessageReaction } from "@/types/chat";

const LazyEmojiPickerPanel = lazy(() => import("./emoji-picker-panel"));

type ReactionPickerProps = {
  reactions?: MessageReaction[];
  currentUserId?: string;
  onReact: (emoji: string) => void;
  variant?: "pill" | "sheet" | "context";
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onClose?: () => void;
  showSeparator?: boolean;
};

/**
 * Renders the 6-emoji quick reaction row + lazy full emoji picker trigger with
 * 40px+ desktop / 44px+ mobile touch targets, active reaction ring, and
 * Left/Right/Home/End keyboard navigation.
 */
export function ReactionPicker({
  reactions,
  currentUserId,
  onReact,
  variant = "pill",
  expanded: controlledExpanded,
  onExpandedChange,
  onClose,
  showSeparator = false,
}: ReactionPickerProps) {
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(false);
  const expanded =
    controlledExpanded !== undefined ? controlledExpanded : uncontrolledExpanded;
  const setExpanded = (next: boolean) => {
    if (onExpandedChange) {
      onExpandedChange(next);
    } else {
      setUncontrolledExpanded(next);
    }
  };

  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const ownEmoji = (() => {
    if (!currentUserId || !reactions) return null;
    const match = reactions.find(
      (r) => extractReactionUser(r.userId).userId === currentUserId
    );
    return match?.emoji ?? null;
  })();

  const totalActions = QUICK_REACTION_EMOJIS.length + 1;

  const handleToolbarKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % totalActions;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + totalActions) % totalActions;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = totalActions - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      event.stopPropagation();
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  const buttonSizeClass =
    variant === "sheet"
      ? "h-11 w-11"
      : "h-11 w-11 md:h-10 md:w-10";

  return (
    <>
      <div
        role="toolbar"
        aria-label="Quick reactions"
        className={cn(
          "flex items-center gap-0.5 select-none",
          variant === "sheet"
            ? "flex-wrap justify-center gap-1 px-0.5 py-0.5 min-[376px]:flex-nowrap min-[376px]:justify-between min-[376px]:gap-0.5"
            : variant === "context"
              ? "justify-between px-1 py-1"
              : "justify-between px-0.5 py-0.5"
        )}
      >
        {QUICK_REACTION_EMOJIS.map((emoji, index) => {
          const isUsed = ownEmoji === emoji;
          const label = getEmojiAccessibleLabel(emoji);
          return (
            <button
              key={emoji}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              aria-label={`React with ${label}`}
              aria-pressed={isUsed}
              onClick={() => onReact(emoji)}
              onKeyDown={(e) => handleToolbarKeyDown(e, index)}
              className={cn(
                "flex shrink-0 items-center justify-center rounded-full text-lg transition-transform outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring active:scale-95 motion-reduce:transition-none",
                buttonSizeClass,
                isUsed
                  ? "bg-row-selected font-semibold ring-2 ring-ring"
                  : "hover:bg-row-hover"
              )}
            >
              <span aria-hidden="true">{emoji}</span>
            </button>
          );
        })}

        {variant === "context" ? (
          <ContextMenuSub
            onOpenChange={(open) => {
              if (open) setExpanded(true);
            }}
          >
            <ContextMenuPrimitive.SubTrigger asChild>
              <button
                ref={(el) => {
                  buttonRefs.current[QUICK_REACTION_EMOJIS.length] = el;
                }}
                type="button"
                aria-label="More reactions"
                onPointerEnter={() => setExpanded(true)}
                onKeyDown={(e) =>
                  handleToolbarKeyDown(e, QUICK_REACTION_EMOJIS.length)
                }
                className={cn(
                  "flex shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                  buttonSizeClass
                )}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </ContextMenuPrimitive.SubTrigger>
            <ContextMenuPortal>
              <ContextMenuSubContent
                collisionPadding={{ top: 72, left: 12, right: 12, bottom: 16 }}
                className="w-[min(23rem,calc(100vw-24px))] p-2.5 focus:outline-hidden"
              >
                {expanded && (
                  <Suspense
                    fallback={
                      <p className="py-4 text-center text-xs text-muted-foreground">
                        Loading emojis…
                      </p>
                    }
                  >
                    <LazyEmojiPickerPanel
                      onSelect={onReact}
                      closeOnSelect
                      onClose={onClose}
                    />
                  </Suspense>
                )}
              </ContextMenuSubContent>
            </ContextMenuPortal>
          </ContextMenuSub>
        ) : (
          <button
            ref={(el) => {
              buttonRefs.current[QUICK_REACTION_EMOJIS.length] = el;
            }}
            type="button"
            aria-label="More reactions"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            onKeyDown={(e) =>
              handleToolbarKeyDown(e, QUICK_REACTION_EMOJIS.length)
            }
            className={cn(
              "flex shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
              buttonSizeClass,
              expanded
                ? "bg-row-selected text-primary-text ring-1 ring-row-selected-border"
                : "hover:bg-row-hover hover:text-foreground"
            )}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {variant !== "context" && expanded && (
        <div className="mt-1.5 border-t border-border/60 pt-2">
          <Suspense
            fallback={
              <p className="py-4 text-center text-xs text-muted-foreground">
                Loading emojis…
              </p>
            }
          >
            <LazyEmojiPickerPanel
              onSelect={onReact}
              closeOnSelect
              onClose={onClose}
            />
          </Suspense>
        </div>
      )}

      {showSeparator && <ContextMenuSeparator />}
    </>
  );
}
