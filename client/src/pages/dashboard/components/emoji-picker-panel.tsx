import { useCallback, useEffect, useState } from "react";
import {
  defaultEmojiDataResolver,
  EmojiPicker,
  type EmojiPickerListCategoryHeaderProps,
  type EmojiPickerListEmojiProps,
  type EmojiPickerListRowProps,
  type EmojiDataResolver,
  getEmojiDetails,
} from "frimousse";
import { AlertCircle, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  notifyEmojiDataReady,
  registerEmojiLabelLookup,
} from "@/lib/emoji-lookup";
import {
  CHATX_EMOJI_LOCALE,
  CHATX_EMOJIBASE_URL,
  getEmojiPickerColumns,
  handleEmojiPickerSelect,
  runEmojiDataResolve,
} from "@/lib/emoji-picker-utils";
import { cn } from "@/lib/utils";

registerEmojiLabelLookup((emoji) => {
  const details = getEmojiDetails(emoji, {
    locale: CHATX_EMOJI_LOCALE,
    emojibaseUrl: CHATX_EMOJIBASE_URL,
  });
  return details?.label ? details.label.toLowerCase() : undefined;
});

export type EmojiPickerPanelProps = {
  onSelect: (emoji: string) => void;
  className?: string;
  closeOnSelect?: boolean;
  onClose?: () => void;
};

function EmojiPickerRow({
  children,
  className,
  style,
  ...props
}: EmojiPickerListRowProps) {
  return (
    <div
      {...props}
      style={{
        ...style,
        display: "grid",
        gridTemplateColumns:
          "repeat(var(--frimousse-list-columns, 8), minmax(0, 1fr))",
      }}
      className={cn("scroll-my-1 px-1", className)}
      data-slot="emoji-picker-row"
    >
      {children}
    </div>
  );
}

function EmojiPickerCategoryHeader({
  category,
  className,
  ...props
}: EmojiPickerListCategoryHeaderProps) {
  return (
    <div
      {...props}
      className={cn(
        "sticky flex h-8 items-center bg-popover/95 px-2 text-xs font-semibold text-muted-foreground backdrop-blur-xs select-none",
        className
      )}
      data-slot="emoji-picker-category-header"
    >
      {category.label}
    </div>
  );
}

function EmojiPickerEmoji({
  emoji,
  className,
  ...props
}: EmojiPickerListEmojiProps) {
  return (
    <button
      {...props}
      aria-label={props["aria-label"] ?? emoji.label}
      className={cn(
        "flex h-11 min-w-11 w-full cursor-pointer items-center justify-center rounded-lg text-xl transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring data-[active]:bg-emoji-active data-[active]:ring-1 data-[active]:ring-ring/40 motion-reduce:transition-none md:h-10 md:min-w-10 md:text-lg",
        className
      )}
      data-slot="emoji-picker-emoji"
    >
      {emoji.emoji}
    </button>
  );
}

/**
 * Shared lazy-loaded Frimousse emoji picker backed by self-hosted English
 * Emojibase assets and styled strictly with ChatX theme tokens.
 */
export function EmojiPickerPanel({
  onSelect,
  className,
  closeOnSelect = true,
  onClose,
}: EmojiPickerPanelProps) {
  const [columns, setColumns] = useState(() =>
    getEmojiPickerColumns(
      typeof window !== "undefined" ? window.innerWidth : 1024
    )
  );
  const [hasLoadError, setHasLoadError] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);

  useEffect(() => {
    const updateColumns = () => {
      setColumns(getEmojiPickerColumns(window.innerWidth));
    };
    updateColumns();
    window.addEventListener("resize", updateColumns);
    return () => window.removeEventListener("resize", updateColumns);
  }, []);

  const resolveEmojiData = useCallback<EmojiDataResolver>(
    (locale, options) =>
      runEmojiDataResolve(locale, options, {
        resolve: (targetLocale, resolveOpts) =>
          defaultEmojiDataResolver(targetLocale, {
            ...options,
            ...resolveOpts,
          }),
        onSuccess: () => {
          setHasLoadError(false);
          notifyEmojiDataReady();
        },
        onError: () => {
          setHasLoadError(true);
        },
      }),
    []
  );

  if (hasLoadError) {
    return (
      <div
        role="alert"
        className={cn(
          "flex h-[320px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive-soft/60 px-4 text-center text-destructive-soft-foreground",
          className
        )}
      >
        <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-semibold">Could not load emojis</p>
          <p className="text-xs opacity-90">
            Check your connection and try again.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setHasLoadError(false);
            setRetryAttempt((prev) => prev + 1);
          }}
          className="min-h-11 gap-1.5 md:min-h-9"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <EmojiPicker.Root
      key={retryAttempt}
      locale={CHATX_EMOJI_LOCALE}
      emojibaseUrl={CHATX_EMOJIBASE_URL}
      columns={columns}
      skinTone="none"
      resolveEmojiData={resolveEmojiData}
      onEmojiSelect={({ emoji }) =>
        handleEmojiPickerSelect({
          emoji,
          onSelect,
          closeOnSelect,
          onClose,
        })
      }
      className={cn(
        "flex w-full min-w-0 flex-col gap-2 bg-popover text-popover-foreground outline-none",
        className
      )}
      data-slot="emoji-picker"
    >
      <div
        className="flex items-center gap-2 rounded-lg border border-input-border bg-background px-2.5 focus-within:ring-2 focus-within:ring-ring"
        data-slot="emoji-picker-search-wrapper"
      >
        <Search
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <EmojiPicker.Search
          aria-label="Search emojis"
          placeholder="Search emojis..."
          onClick={(e) => {
            e.stopPropagation();
          }}
          className="h-10 w-full bg-transparent text-base text-foreground placeholder:text-muted-foreground outline-none [&::-webkit-search-cancel-button]:cursor-pointer [&::-webkit-search-cancel-button]:opacity-70 [&::-webkit-search-cancel-button]:grayscale md:h-9 md:text-sm"
        />
      </div>

      <EmojiPicker.Viewport
        tabIndex={0}
        aria-label="Emoji list"
        className="scrollbar-thin relative h-[min(272px,44dvh)] w-full overflow-y-auto rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/50 md:h-[320px]"
        data-slot="emoji-picker-viewport"
      >
        <EmojiPicker.Loading
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-popover px-4 text-muted-foreground"
          data-slot="emoji-picker-loading"
        >
          <div className="grid grid-cols-6 gap-2 opacity-60" aria-hidden="true">
            {Array.from({ length: 18 }).map((_, idx) => (
              <span
                key={idx}
                className="h-7 w-7 animate-pulse rounded-md bg-muted motion-reduce:animate-none"
              />
            ))}
          </div>
          <span className="text-xs font-medium">Loading emojis…</span>
        </EmojiPicker.Loading>

        <EmojiPicker.Empty
          className="absolute inset-0 flex items-center justify-center px-3 py-6 text-center text-sm text-muted-foreground"
          data-slot="emoji-picker-empty"
        >
          No emoji found.
        </EmojiPicker.Empty>

        <EmojiPicker.List
          className="pb-1 select-none"
          components={{
            CategoryHeader: EmojiPickerCategoryHeader,
            Row: EmojiPickerRow,
            Emoji: EmojiPickerEmoji,
          }}
          data-slot="emoji-picker-list"
        />
      </EmojiPicker.Viewport>

      <div
        className="flex items-center justify-between gap-2 border-t border-border pt-2"
        data-slot="emoji-picker-footer"
      >
        <div className="min-w-0 flex-1">
          <EmojiPicker.ActiveEmoji>
            {({ emoji }) =>
              emoji ? (
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center text-lg leading-none"
                    aria-hidden="true"
                  >
                    {emoji.emoji}
                  </span>
                  <span className="truncate text-xs font-medium text-popover-foreground">
                    {emoji.label}
                  </span>
                </div>
              ) : (
                <span className="truncate text-xs text-muted-foreground">
                  Select an emoji…
                </span>
              )
            }
          </EmojiPicker.ActiveEmoji>
        </div>

        <EmojiPicker.SkinToneSelector
          aria-label="Change skin tone"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-input-border bg-card text-lg transition-colors outline-none hover:bg-emoji-active focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:h-9 md:w-9"
        />
      </div>
    </EmojiPicker.Root>
  );
}

export default EmojiPickerPanel;
