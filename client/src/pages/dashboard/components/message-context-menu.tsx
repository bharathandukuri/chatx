import { useState } from "react";
import { Edit, Eye, Reply, Trash2 } from "lucide-react";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import useAuth from "@/context/auth.context";
import type {
  MessageWithStatus,
  PopulatedMessage,
  PublicUser,
} from "@/types/chat";
import { MessageReactionBar } from "./message-reaction-bar";
import { SeenByModal } from "./seen-by-modal";

type MessageContextMenuContentProps = {
  message: PopulatedMessage | MessageWithStatus;
  isOwn: boolean;
  isDm: boolean;
  status: string;
  participants?: (PublicUser | null)[];
  onReply?: (msg: PopulatedMessage) => void;
  onReact: (emoji: string) => void;
  onEdit?: () => void;
  onDelete: () => void;
  onCopy: () => void;
};

export function MessageContextMenuContent({
  message,
  isOwn,
  isDm,
  status,
  participants,
  onReply,
  onReact,
  onEdit,
  onDelete,
  onCopy,
}: MessageContextMenuContentProps) {
  const { accessTokenPayload } = useAuth();
  const currentUserId = accessTokenPayload?.sub;
  const [isViewsOpen, setIsViewsOpen] = useState(false);

  return (
    <ContextMenuContent className="w-60">
      {status !== "sending" && !message.isDeleted && (
        <MessageReactionBar
          reactions={message.reactions}
          currentUserId={currentUserId}
          onReact={onReact}
        />
      )}

      {onReply && status !== "sending" && !message.isDeleted && (
        <ContextMenuItem onClick={() => onReply(message as PopulatedMessage)}>
          <Reply className="mr-2 h-4 w-4" />
          Reply
        </ContextMenuItem>
      )}

      {!isDm && status === "sent" && !message.isDeleted && (
        <ContextMenuItem
          onSelect={(e) => {
            e.preventDefault();
            setIsViewsOpen(true);
          }}
        >
          <Eye className="mr-2 h-4 w-4" />
          Seen by...
        </ContextMenuItem>
      )}

      {message.text && !message.isDeleted && (
        <ContextMenuItem onClick={onCopy}>Copy text</ContextMenuItem>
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

      <SeenByModal
        open={isViewsOpen}
        onOpenChange={setIsViewsOpen}
        readBy={message.readBy}
        participants={participants}
      />
    </ContextMenuContent>
  );
}
