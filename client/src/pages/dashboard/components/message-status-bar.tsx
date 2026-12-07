import { AlertCircle, Check, CheckCheck, Clock, Loader2, RotateCcw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatBubbleFullTimestamp,
  formatBubbleTimestamp,
} from "@/lib/message-stream-utils";
import { cn } from "@/lib/utils";
import type { MessageStatus, MessageWithStatus, PopulatedMessage } from "@/types/chat";

type MessageStatusBarProps = {
  message: PopulatedMessage | MessageWithStatus;
  isOwn: boolean;
  isDm: boolean;
  isSeen: boolean;
  status: MessageStatus | "sent";
  progress?: number;
  overlay?: boolean;
  onCancelUpload?: () => void;
  onRetryFailed?: () => void;
  onDeleteFailed?: () => void;
};

/**
 * Renders inside-bubble bottom-right metadata (timestamp, "(edited)", and
 * read/sent ticks using `--tick-sent` / `--tick-read`) plus inline failure actions.
 */
export function MessageStatusBar({
  message,
  isOwn,
  isDm,
  isSeen,
  status,
  progress,
  overlay = false,
  onCancelUpload,
  onRetryFailed,
  onDeleteFailed,
}: MessageStatusBarProps) {
  const shortTime = formatBubbleTimestamp(message.createdAt);
  const fullTime = formatBubbleFullTimestamp(message.createdAt);

  return (
    <div
      className={cn(
        "flex items-center justify-end gap-1 text-[11px] leading-none tabular-nums select-none",
        overlay
          ? "rounded-full bg-media-overlay-bg px-2 py-0.5 text-media-overlay-foreground backdrop-blur-xs"
          : isOwn
            ? "text-[var(--bubble-sent-muted)]"
            : "text-[var(--bubble-received-muted)]"
      )}
    >
      {message.isEdited && !message.isDeleted && (
        <span className="font-medium">(edited)</span>
      )}

      <time
        dateTime={new Date(message.createdAt).toISOString()}
        title={fullTime}
      >
        {shortTime}
      </time>

      {isOwn && status === "sending" && (
        <span className="inline-flex items-center gap-1">
          {progress !== undefined && progress > 0 && progress < 100 ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <span>{progress}%</span>
            </>
          ) : (
            <Clock className="h-3 w-3" aria-label="Sending" />
          )}
          {onCancelUpload && (
            <button
              type="button"
              onClick={onCancelUpload}
              aria-label="Cancel upload"
              title="Cancel upload"
              className="ml-0.5 rounded-full p-0.5 hover:bg-surface-hover-dim focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </span>
      )}

      {isOwn && status === "error" && (
        <span className="inline-flex items-center gap-0.5 font-medium text-destructive">
          <AlertCircle className="h-3 w-3" aria-label="Failed to send" />
        </span>
      )}

      {isOwn && status === "sent" && isDm && (
        <span className="inline-flex shrink-0">
          {isSeen ? (
            <CheckCheck
              className={cn(
                "h-3.5 w-3.5",
                overlay ? "text-media-tick-read" : "text-[var(--tick-read)]"
              )}
              aria-label="Read"
            />
          ) : (
            <Check
              className={cn(
                "h-3.5 w-3.5",
                overlay ? "text-media-overlay-muted" : "text-[var(--tick-sent)]"
              )}
              aria-label="Sent"
            />
          )}
        </span>
      )}

      {status === "error" && (onRetryFailed || onDeleteFailed) && !overlay && (
        <span className="ml-1 inline-flex items-center gap-0.5">
          {onRetryFailed && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="h-5 w-5 text-foreground hover:text-primary-text"
              aria-label="Retry send"
              title="Retry send"
              onClick={onRetryFailed}
            >
              <RotateCcw className="h-3 w-3" />
            </Button>
          )}
          {onDeleteFailed && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="h-5 w-5 text-destructive hover:text-destructive"
              aria-label="Delete failed message"
              title="Delete failed message"
              onClick={onDeleteFailed}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
        </span>
      )}
    </div>
  );
}
