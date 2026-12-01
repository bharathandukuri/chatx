import { Edit, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PopulatedMessage } from "@/types/chat";

type ReplyEditBannerProps = {
  editingMessage: PopulatedMessage | null;
  replyingTo: PopulatedMessage | null;
  onCancelEdit: () => void;
  onClearReply: () => void;
};

export function ReplyEditBanner({
  editingMessage,
  replyingTo,
  onCancelEdit,
  onClearReply,
}: ReplyEditBannerProps) {
  return (
    <>
      {editingMessage && (
        <div className="flex animate-in items-center gap-3 rounded-l-none rounded-r-xl border border-l-4 border-y-border/50 border-r-border/50 border-l-amber-500 bg-amber-50/40 px-3 py-2.5 text-sm duration-150 slide-in-from-bottom-2 dark:bg-amber-500/5">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-600 uppercase dark:text-amber-400">
              <Edit className="h-3 w-3" />
              Editing message
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {editingMessage.text}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onCancelEdit}
            className="h-6 w-6 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {replyingTo && (
        <div className="flex animate-in items-center gap-3 rounded-l-none rounded-r-xl border border-l-4 border-y-border/50 border-r-border/50 border-l-primary bg-muted/60 px-3 py-2.5 text-sm duration-150 slide-in-from-bottom-2 dark:bg-muted/30">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-wider text-primary uppercase">
              Replying to {replyingTo.senderId?.name ?? "Deleted user"}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {replyingTo.text ||
                (replyingTo.attachments?.length ? "📎 Attachment" : "Message")}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onClearReply}
            className="h-6 w-6 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
    </>
  );
}
