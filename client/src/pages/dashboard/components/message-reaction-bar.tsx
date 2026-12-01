import { useMemo, useState } from "react";
import { ContextMenu as ContextMenuPrimitive } from "radix-ui";
import {
  ContextMenuPortal,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
} from "@/components/ui/context-menu";
import {
  EMOJI_CATEGORIES,
  EMOJI_NAMES,
  QUICK_EMOJIS,
} from "@/lib/emoji-constants";
import { cn } from "@/lib/utils";
import type { MessageWithStatus, PopulatedMessage } from "@/types/chat";

type MessageReactionBarProps = {
  reactions?: (PopulatedMessage | MessageWithStatus)["reactions"];
  currentUserId?: string;
  onReact: (emoji: string) => void;
};

export function MessageReactionBar({
  reactions,
  currentUserId,
  onReact,
}: MessageReactionBarProps) {
  const [selectedCategory, setSelectedCategory] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");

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

  const filteredEmojis = useMemo(() => {
    if (!searchQuery) return [];
    const query = searchQuery.toLowerCase().trim();
    const results: string[] = [];

    for (const cat of EMOJI_CATEGORIES) {
      for (const emoji of cat.emojis) {
        const desc = EMOJI_NAMES[emoji]?.toLowerCase() || "";
        if (emoji === query || desc.includes(query)) {
          results.push(emoji);
        }
      }
    }
    return Array.from(new Set(results));
  }, [searchQuery]);

  const displayedEmojis = searchQuery
    ? filteredEmojis
    : EMOJI_CATEGORIES[selectedCategory].emojis;

  return (
    <>
      <div className="flex items-center justify-between gap-1 px-2.5 py-1.5 select-none">
        {QUICK_EMOJIS.map((emoji) => {
          const isUsed = isEmojiUsed(emoji);
          return (
            <button
              key={emoji}
              onClick={() => onReact(emoji)}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full text-base transition-all hover:scale-120 active:scale-95",
                isUsed
                  ? "bg-primary/25 font-semibold ring-2 ring-primary/40"
                  : "hover:bg-accent"
              )}
            >
              {emoji}
            </button>
          );
        })}

        <ContextMenuSub>
          <ContextMenuPrimitive.SubTrigger asChild>
            <button className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-sm font-bold text-muted-foreground outline-hidden transition-all hover:scale-120 hover:bg-accent active:scale-95">
              +
            </button>
          </ContextMenuPrimitive.SubTrigger>
          <ContextMenuPortal>
            <ContextMenuSubContent className="w-72 p-2 focus:outline-hidden">
              <div className="flex flex-col gap-2">
                <input
                  type="text"
                  placeholder="Search emojis..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs outline-hidden focus:ring-1 focus:ring-primary"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                  }}
                />

                {!searchQuery && (
                  <div className="mb-0.5 flex justify-between border-b border-border/40 pb-1.5">
                    {EMOJI_CATEGORIES.map((cat, idx) => (
                      <button
                        key={cat.name}
                        title={cat.name}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setSelectedCategory(idx);
                        }}
                        className={cn(
                          "flex h-7 w-7 items-center justify-center rounded-md text-sm transition-all",
                          selectedCategory === idx
                            ? "scale-105 bg-accent font-semibold text-accent-foreground"
                            : "opacity-60 hover:bg-accent/40 hover:opacity-100"
                        )}
                      >
                        {cat.icon}
                      </button>
                    ))}
                  </div>
                )}

                <div className="max-h-48 overflow-y-auto pr-1">
                  {searchQuery && displayedEmojis.length === 0 ? (
                    <p className="py-4 text-center text-[11px] text-muted-foreground">
                      No matching emojis found
                    </p>
                  ) : (
                    <div className="grid grid-cols-6 gap-1">
                      {displayedEmojis.map((emoji) => {
                        const isUsed = isEmojiUsed(emoji);
                        return (
                          <button
                            key={emoji}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              onReact(emoji);
                            }}
                            className={cn(
                              "flex h-8 w-8 items-center justify-center rounded-md text-lg transition-all",
                              isUsed
                                ? "bg-primary/25 font-semibold ring-2 ring-primary/40"
                                : "hover:scale-115 hover:bg-accent active:scale-95"
                            )}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </ContextMenuSubContent>
          </ContextMenuPortal>
        </ContextMenuSub>
      </div>
      <ContextMenuSeparator />
    </>
  );
}
