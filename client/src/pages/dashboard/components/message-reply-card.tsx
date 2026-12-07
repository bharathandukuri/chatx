import { getAttachmentPreviewLabel } from "@/lib/attachment-utils";
import { DELETED_USER_NAME, getSenderColorVar, getUserDisplayName } from "@/lib/chat-utils";
import { cn } from "@/lib/utils";
import type { PopulatedMessage } from "@/types/chat";

type MessageReplyCardProps = {
  reply: PopulatedMessage;
  isOwn: boolean;
  isGroup?: boolean;
  onScrollToReply: () => void;
};

/**
 * Clickable quoted reply preview using Option B quote tokens with AA dark-mode
 * contrast for both active and deleted original messages.
 */
export function MessageReplyCard({
  reply,
  isOwn,
  isGroup = false,
  onScrollToReply,
}: MessageReplyCardProps) {
  const senderName = getUserDisplayName(reply.senderId);
  const isDeletedSender = !reply.senderId || senderName === DELETED_USER_NAME;
  const senderColor = isDeletedSender
    ? "var(--bubble-quote-accent)"
    : isGroup
      ? getSenderColorVar(reply.senderId?._id, senderName)
      : "var(--bubble-quote-accent)";

  const previewText = reply.isDeleted
    ? "This message was deleted"
    : reply.text?.trim() || getAttachmentPreviewLabel(reply.attachments) || "Message";

  return (
    <button
      type="button"
      onClick={onScrollToReply}
      aria-label={`Jump to replied message from ${senderName}`}
      className={cn(
        "m-1.5 flex w-[calc(100%-0.75rem)] cursor-pointer flex-col rounded-r-lg border-l-[3px] px-2.5 py-1.5 text-left text-xs transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
        isOwn
          ? "border-l-[var(--quote-sent-bar)] bg-[var(--quote-sent-bg)] text-[var(--quote-sent-foreground)] hover:opacity-95 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bubble-sent)]"
          : "border-l-[var(--quote-received-bar)] bg-[var(--quote-received-bg)] text-[var(--bubble-received-foreground)] hover:opacity-95 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bubble-received)]"
      )}
    >
      <span
        className="mb-0.5 truncate text-[11px] font-semibold"
        style={{ color: senderColor }}
      >
        {senderName}
      </span>
      <p
        className={cn(
          "line-clamp-2 leading-snug",
          reply.isDeleted
            ? "italic text-[var(--bubble-quote-accent)]"
            : isOwn
              ? "text-[var(--quote-sent-muted)]"
              : "text-[var(--bubble-received-muted)]"
        )}
      >
        {previewText}
      </p>
    </button>
  );
}
