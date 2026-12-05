import { lazy, Suspense, useState } from "react";
import { ContextMenu as ContextMenuPrimitive } from "radix-ui";
import { Plus } from "lucide-react";
import {
  ContextMenuPortal,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
} from "@/components/ui/context-menu";
import { cn } from "@/lib/utils";
import type { MessageWithStatus, PopulatedMessage } from "@/types/chat";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"] as const;

const LazyEmojiPickerPanel = lazy(() => import("./emoji-picker-panel"));

type MessageReactionBarProps = {
  reactions?: (PopulatedMessage | MessageWithStatus)["reactions"];
  currentUserId?: string;
  onReact: (emoji: string) => void;
  mode?: "context" | "inline";
  showSeparator?: boolean;
};

export function MessageReactionBar({
  reactions,
  currentUserId,
  onReact,
  mode = "context",
  showSeparator = true,
}: MessageReactionBarProps) {
  const [expanded, setExpanded] = useState(false);

  const isEmojiUsed = (emoji: string) => {
    if (!currentUserId || !reactions) return false;
    return reactions.some((r) => {
      const reactionUserId =
        typeof r.userId === "object" && r.userId !== null
          ? r.userId._id
          : String(r.userId);
      return reactionUserId === currentUserId && r.emoji === emoji;
    });
  };

  return (
    <>
      <div className="flex items-center justify-between gap-1 px-2 py-1.5 select-none">
        {QUICK_EMOJIS.map((emoji) => {
          const isUsed = isEmojiUsed(emoji);
          return (
            <button
              key={emoji}
              type="button"
              aria-label={`React with ${emoji}`}
              aria-pressed={isUsed}
              onClick={() => onReact(emoji)}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full text-base transition-transform outline-none hover:scale-115 focus-visible:ring-2 focus-visible:ring-ring active:scale-95 motion-reduce:transition-none",
                isUsed
                  ? "bg-row-selected font-semibold ring-2 ring-primary/50"
                  : "hover:bg-row-hover"
              )}
            >
              {emoji}
            </button>
          );
        })}

        {mode === "context" ? (
          <ContextMenuSub
            onOpenChange={(open) => {
              if (open) setExpanded(true);
            }}
          >
            <ContextMenuPrimitive.SubTrigger asChild>
              <button
                type="button"
                aria-label="More reactions"
                onPointerEnter={() => setExpanded(true)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </ContextMenuPrimitive.SubTrigger>
            <ContextMenuPortal>
              <ContextMenuSubContent className="w-72 p-2.5 focus:outline-hidden">
                {expanded && (
                  <Suspense
                    fallback={
                      <p className="py-4 text-center text-xs text-muted-foreground">
                        Loading emojis...
                      </p>
                    }
                  >
                    <LazyEmojiPickerPanel
                      reactions={reactions}
                      currentUserId={currentUserId}
                      onReact={onReact}
                    />
                  </Suspense>
                )}
              </ContextMenuSubContent>
            </ContextMenuPortal>
          </ContextMenuSub>
        ) : (
          <button
            type="button"
            aria-label="More reactions"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className={cn(
              "flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              expanded
                ? "bg-row-selected text-primary-text"
                : "hover:bg-row-hover hover:text-foreground"
            )}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {mode === "inline" && expanded && (
        <div className="border-t border-border/60 p-2">
          <Suspense
            fallback={
              <p className="py-4 text-center text-xs text-muted-foreground">
                Loading emojis...
              </p>
            }
          >
            <LazyEmojiPickerPanel
              reactions={reactions}
              currentUserId={currentUserId}
              onReact={onReact}
            />
          </Suspense>
        </div>
      )}

      {showSeparator && <ContextMenuSeparator />}
    </>
  );
}
