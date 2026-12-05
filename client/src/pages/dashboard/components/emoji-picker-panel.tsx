import { useMemo, useRef, useState } from "react";
import { EMOJI_CATEGORIES, EMOJI_NAMES } from "@/lib/emoji-constants";
import { getEmojiAccessibleLabel } from "@/lib/reaction-utils";
import { cn } from "@/lib/utils";
import type { MessageReaction } from "@/types/chat";

type EmojiPickerPanelProps = {
  reactions?: MessageReaction[];
  currentUserId?: string;
  onReact: (emoji: string) => void;
};

const GRID_COLUMNS = 6;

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
  const gridButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const categoryButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const ownEmoji = useMemo(() => {
    if (!currentUserId || !reactions) return null;
    const match = reactions.find((r) => {
      const uid =
        typeof r.userId === "object" && r.userId !== null
          ? r.userId._id
          : String(r.userId ?? "");
      return uid === currentUserId;
    });
    return match?.emoji ?? null;
  }, [reactions, currentUserId]);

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

  const handleCategoryKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const count = EMOJI_CATEGORIES.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % count;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + count) % count;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = count - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      event.stopPropagation();
      setSelectedCategory(nextIndex);
      categoryButtonRefs.current[nextIndex]?.focus();
    }
  };

  const handleGridKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const count = displayedEmojis.length;
    if (count === 0) return;

    let nextIndex: number | null = null;
    switch (event.key) {
      case "ArrowRight":
        nextIndex = (index + 1) % count;
        break;
      case "ArrowLeft":
        nextIndex = (index - 1 + count) % count;
        break;
      case "ArrowDown":
        nextIndex = Math.min(count - 1, index + GRID_COLUMNS);
        break;
      case "ArrowUp":
        nextIndex = Math.max(0, index - GRID_COLUMNS);
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = count - 1;
        break;
      default:
        break;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      event.stopPropagation();
      gridButtonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <input
        type="text"
        placeholder="Search emojis..."
        aria-label="Search emojis"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="w-full rounded-lg border border-input-border bg-background px-2.5 py-1.5 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring md:text-xs"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onKeyDown={(e) => {
          if (e.key !== "Escape") {
            e.stopPropagation();
          }
        }}
      />

      {!searchQuery && (
        <div
          role="tablist"
          aria-label="Emoji categories"
          className="mb-0.5 flex justify-between gap-0.5 border-b border-border/60 pb-1.5"
        >
          {EMOJI_CATEGORIES.map((cat, idx) => (
            <button
              key={cat.name}
              ref={(el) => {
                categoryButtonRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selectedCategory === idx}
              title={cat.name}
              aria-label={cat.name}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSelectedCategory(idx);
              }}
              onKeyDown={(e) => handleCategoryKeyDown(e, idx)}
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-lg text-base transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:h-10 md:w-10",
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

      <div className="scrollbar-thin max-h-52 overflow-y-auto pr-0.5">
        {searchQuery && displayedEmojis.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No matching emojis found
          </p>
        ) : (
          <div className="grid grid-cols-6 justify-items-center gap-1">
            {displayedEmojis.map((emoji, idx) => {
              const isUsed = ownEmoji === emoji;
              const accessibleName = getEmojiAccessibleLabel(
                emoji,
                EMOJI_NAMES[emoji]
              );
              return (
                <button
                  key={emoji}
                  ref={(el) => {
                    gridButtonRefs.current[idx] = el;
                  }}
                  type="button"
                  aria-label={`React with ${accessibleName}`}
                  aria-pressed={isUsed}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onReact(emoji);
                  }}
                  onKeyDown={(e) => handleGridKeyDown(e, idx)}
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-xl text-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:h-10 md:w-10",
                    isUsed
                      ? "bg-row-selected font-semibold ring-2 ring-ring"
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
