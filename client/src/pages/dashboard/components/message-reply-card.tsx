import type { PopulatedMessage } from '@/types/chat';
import { getAttachmentPreviewLabel } from '@/lib/attachment-utils';
import { cn } from '@/lib/utils';

type MessageReplyCardProps = {
  reply: PopulatedMessage;
  isOwn: boolean;
  onScrollToReply: () => void;
};

export function MessageReplyCard({ reply, isOwn, onScrollToReply }: MessageReplyCardProps) {
  return (
    <div
      onClick={onScrollToReply}
      className={cn(
        'flex flex-col border-l-4 px-3 py-1.5 text-xs cursor-pointer hover:opacity-90 select-none transition-all duration-150 m-1.5 rounded-r-md',
        isOwn
          ? 'border-primary-foreground/50 bg-primary-foreground/15 text-primary-foreground'
          : 'border-primary bg-muted/80 text-card-foreground'
      )}
    >
      <span className={cn('font-semibold text-[11px] mb-0.5', isOwn ? 'text-primary-foreground/90' : 'text-primary')}>
        {reply.senderId?.name ?? 'Deleted user'}
      </span>
      <p className="line-clamp-2 opacity-85 leading-normal">
        {reply.isDeleted
          ? 'This message was deleted'
          : reply.text?.trim() || getAttachmentPreviewLabel(reply.attachments) || 'Message'}
      </p>
    </div>
  );
}
