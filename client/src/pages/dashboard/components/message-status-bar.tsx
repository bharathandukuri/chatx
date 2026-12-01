import { AlertCircle, Check, CheckCheck, Loader2, X, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatMessageTime } from '@/lib/chat-utils';
import type { MessageStatus, PopulatedMessage, MessageWithStatus } from '@/types/chat';

type MessageStatusBarProps = {
  message: PopulatedMessage | MessageWithStatus;
  isOwn: boolean;
  isDm: boolean;
  isSeen: boolean;
  status: MessageStatus | 'sent';
  progress?: number;
  onCancelUpload?: () => void;
  onRetryFailed?: () => void;
  onDeleteFailed?: () => void;
};

export function MessageStatusBar({
  message,
  isOwn,
  isDm,
  isSeen,
  status,
  progress,
  onCancelUpload,
  onRetryFailed,
  onDeleteFailed,
}: MessageStatusBarProps) {
  return (
    <div className={cn('flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground', isOwn && 'flex-row-reverse')}>
      <span>{formatMessageTime(message.createdAt)}</span>

      {message.isEdited && !message.isDeleted && (
        <span className="opacity-75 font-medium">(edited)</span>
      )}

      {status === 'sending' && (
        <span className="inline-flex items-center gap-1">
          <Loader2 className="h-3 w-3 animate-spin" />
          {progress !== undefined && <span>{progress}%</span>}
        </span>
      )}

      {status === 'error' && (
        <span className="inline-flex items-center gap-1 font-medium text-destructive">
          <AlertCircle className="h-3 w-3" />
          <span>Failed</span>
        </span>
      )}

      {isOwn && status === 'sent' && isDm && (
        <span className="inline-flex">
          {isSeen ? (
            <CheckCheck className="h-3.5 w-3.5 text-primary animate-in fade-in-0 duration-200" />
          ) : (
            <Check className="h-3.5 w-3.5 opacity-60" />
          )}
        </span>
      )}

      {onCancelUpload && status === 'sending' && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="h-5 w-5"
          aria-label="Cancel upload"
          title="Cancel upload"
          onClick={onCancelUpload}
        >
          <X className="h-3 w-3" />
        </Button>
      )}

      {status === 'error' && (
        <span className="inline-flex items-center gap-0.5">
          {onRetryFailed && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="h-5 w-5 text-foreground hover:text-primary"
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
