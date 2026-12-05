import { Copy, Edit, Eye, Reply, Trash2 } from "lucide-react";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import type { MessageWithStatus, PopulatedMessage } from "@/types/chat";
import { ReactionPicker } from "./reaction-picker";

type MessageContextMenuContentProps = {
  message: PopulatedMessage | MessageWithStatus;
  currentUserId: string;
  isOwn: boolean;
  isDm: boolean;
  status: string;
  onReply?: (msg: PopulatedMessage) => void;
  onReact: (emoji: string) => void;
  onOpenSeenBy: () => void;
  onEdit?: () => void;
  onDelete: () => void;
  onCopy: () => void;
};

export function MessageContextMenuContent({
  message,
  currentUserId,
  isOwn,
  isDm,
  status,
  onReply,
  onReact,
  onOpenSeenBy,
  onEdit,
  onDelete,
  onCopy,
}: MessageContextMenuContentProps) {
  return (
    <ContextMenuContent className="w-auto min-w-56">
      {status !== "sending" && !message.isDeleted && !message.isSystem && (
        <ReactionPicker
          reactions={message.reactions}
          currentUserId={currentUserId}
          onReact={onReact}
          variant="context"
          showSeparator
        />
      )}

      {onReply && status !== "sending" && !message.isDeleted && (
        <ContextMenuItem onClick={() => onReply(message as PopulatedMessage)}>
          <Reply className="mr-2 h-4 w-4" />
          Reply
        </ContextMenuItem>
      )}

      {!isDm && status === "sent" && !message.isDeleted && (
        <ContextMenuItem onSelect={onOpenSeenBy}>
          <Eye className="mr-2 h-4 w-4" />
          Seen by...
        </ContextMenuItem>
      )}

      {message.text && !message.isDeleted && (
        <ContextMenuItem onClick={onCopy}>
          <Copy className="mr-2 h-4 w-4" />
          Copy text
        </ContextMenuItem>
      )}

      {isOwn && !message.isDeleted && (status === "sent" || status === "error") && (
        <>
          <ContextMenuSeparator />
          {status === "sent" && message.text && onEdit && (
            <ContextMenuItem onClick={onEdit}>
              <Edit className="mr-2 h-4 w-4" />
              Edit message
            </ContextMenuItem>
          )}
          <ContextMenuItem variant="destructive" onClick={onDelete}>
            <Trash2 className="mr-2 h-4 w-4" />
            Delete message
          </ContextMenuItem>
        </>
      )}
    </ContextMenuContent>
  );
}
