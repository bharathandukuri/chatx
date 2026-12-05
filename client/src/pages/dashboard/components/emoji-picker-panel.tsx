import { useMemo, useState } from "react";
import { EMOJI_CATEGORIES, EMOJI_NAMES } from "@/lib/emoji-constants";
import { cn } from "@/lib/utils";
import type { MessageWithStatus, PopulatedMessage } from "@/types/chat";

type EmojiPickerPanelProps = {
  reactions?: (PopulatedMessage | MessageWithStatus)["reactions"];
  currentUserId?: string;
  onReact: (emoji: string) => void;
};

/**
 * Lazy-loaded emoji category & search picker panel mounted only when the
 * user expands full emoji reactions on a message.
 */
export function EmojiPickerPanel({
  reactions,
  currentUserId,
  onReact,
}: EmojiPickerPanelProps) {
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
    <div className="flex flex-col gap-2">
      <input
        type="text"
        placeholder="Search emojis..."
        aria-label="Search emojis"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="w-full rounded-md border border-input-border bg-background px-2.5 py-1.5 text-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
        }}
      />

      {!searchQuery && (
        <div className="mb-0.5 flex justify-between border-b border-border/60 pb-1.5">
          {EMOJI_CATEGORIES.map((cat, idx) => (
            <button
              key={cat.name}
              type="button"
              title={cat.name}
              aria-label={cat.name}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSelectedCategory(idx);
              }}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-md text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                selectedCategory === idx
                  ? "bg-row-selected font-semibold text-primary-text ring-1 ring-row-selected-border"
                  : "text-muted-foreground hover:bg-row-hover hover:text-foreground"
              )}
            >
              {cat.icon}
            </button>
          ))}
        </div>
      )}

      <div className="scrollbar-thin max-h-48 overflow-y-auto pr-1">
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
                  type="button"
                  aria-label={`React with ${EMOJI_NAMES[emoji] || emoji}`}
                  aria-pressed={isUsed}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onReact(emoji);
                  }}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-md text-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    isUsed
                      ? "bg-row-selected font-semibold ring-2 ring-primary/50"
                      : "hover:bg-row-hover"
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
  );
}

export default EmojiPickerPanel;
