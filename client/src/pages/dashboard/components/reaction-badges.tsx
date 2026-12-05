import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type ReactionCount = {
  emoji: string;
  count: number;
  users: string[];
  hasOwnReacted?: boolean;
};

type ReactionBadgesProps = {
  reactions: ReactionCount[];
  isOwn: boolean;
  onReact: (emoji: string) => void;
};

/**
 * Displays interactive reaction chips beneath a message bubble with accessible
 * who-reacted tooltips on hover and focus.
 */
export function ReactionBadges({
  reactions,
  isOwn,
  onReact,
}: ReactionBadgesProps) {
  if (reactions.length === 0) return null;

  return (
    <div
      className={cn(
        "mt-1 flex flex-wrap gap-1",
        isOwn ? "justify-end" : "justify-start"
      )}
    >
      {reactions.map(({ emoji, count, users, hasOwnReacted }) => {
        const whoText =
          users.length > 0 ? users.join(", ") : "Participant";
        const tooltipLabel = `${emoji} ${whoText}`;
        return (
          <Tooltip key={emoji}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`${emoji} reaction (${count}), from ${whoText}`}
                aria-pressed={Boolean(hasOwnReacted)}
                onClick={() => onReact(emoji)}
                className={cn(
                  "flex min-h-6 items-center gap-1 rounded-full border px-2 py-0.5 text-xs tabular-nums shadow-2xs transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                  hasOwnReacted
                    ? "border-row-selected-border bg-row-selected font-semibold text-primary-text"
                    : "border-border bg-card text-foreground hover:bg-row-hover"
                )}
              >
                <span aria-hidden="true">{emoji}</span>
                <span className="text-[11px] font-medium">{count}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">{tooltipLabel}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
