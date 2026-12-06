import { Edit, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PopulatedMessage } from "@/types/chat";

type ReplyEditBannerProps = {
  editingMessage: PopulatedMessage | null;
  replyingTo: PopulatedMessage | null;
  onCancelEdit: () => void;
  onClearReply: () => void;
};

/**
 * Displays active reply or message-edit context banners above the composer
 * using semantic design tokens and accessible close buttons.
 */
export function ReplyEditBanner({
  editingMessage,
  replyingTo,
  onCancelEdit,
  onClearReply,
}: ReplyEditBannerProps) {
  if (!editingMessage && !replyingTo) return null;

  return (
    <div className="space-y-2">
      {editingMessage && (
        <div
          data-slot="composer-edit-banner"
          className="flex animate-in items-center gap-3 rounded-l-none rounded-r-xl border border-l-4 border-y-border border-r-border border-l-primary bg-row-selected/70 px-3 py-2 text-sm duration-150 slide-in-from-bottom-2 motion-reduce:animate-none"
        >
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-primary-text uppercase">
              <Edit className="h-3 w-3" aria-hidden="true" />
              Editing message
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {editingMessage.text}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Cancel editing message"
            onClick={onCancelEdit}
            className="h-9 w-9 shrink-0 rounded-lg text-muted-foreground hover:bg-row-hover hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      )}

      {replyingTo && (
        <div
          data-slot="composer-reply-banner"
          className="flex animate-in items-center gap-3 rounded-l-none rounded-r-xl border border-l-4 border-y-border border-r-border border-l-primary bg-muted/65 px-3 py-2 text-sm duration-150 slide-in-from-bottom-2 motion-reduce:animate-none"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-wider text-primary-text uppercase">
              Replying to {replyingTo.senderId?.name ?? "Deleted user"}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {replyingTo.text ||
                (replyingTo.attachments?.length ? "Attachment" : "Message")}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Cancel reply"
            onClick={onClearReply}
            className="h-9 w-9 shrink-0 rounded-lg text-muted-foreground hover:bg-row-hover hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
