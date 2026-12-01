import { useMemo } from "react";
import { useChatStore } from "@/store/chat";
import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { cn } from "@/lib/utils";
import { getAvatarUrl, getInitials, getUserDisplayName } from "@/lib/chat-utils";
import { isMessageReadBy } from "@/lib/message-utils";
import type { MessageWithStatus, PopulatedMessage, PublicUser } from "@/types/chat";
import { MessageAttachments } from "./message-attachments";
import { deleteMessage, reactToMessage } from "@/api/methods/messages";
import { toast } from "sonner";
import { MessageReplyCard } from "@/pages/dashboard/components/message-reply-card";
import { MessageStatusBar } from "@/pages/dashboard/components/message-status-bar";
import { ReactionBadges } from "@/pages/dashboard/components/reaction-badges";
import { MessageContextMenuContent } from "@/pages/dashboard/components/message-context-menu";

type MessageBubbleProps = {
  message: PopulatedMessage | MessageWithStatus;
  isOwn: boolean;
  showSender?: boolean;
  isDm?: boolean;
  otherUserId?: string;
  onReply?: (message: PopulatedMessage) => void;
  onEdit?: (message: PopulatedMessage) => void;
  participants?: (PublicUser | null)[];
};

export function MessageBubble({
  message,
  isOwn,
  showSender = false,
  isDm = false,
  otherUserId,
  onReply,
  onEdit,
  participants,
}: MessageBubbleProps) {
  const status = "status" in message ? message.status : "sent";
  const progress = "progress" in message ? message.progress : undefined;
  const sender = message.senderId;
  const senderName = getUserDisplayName(sender);
  const avatarUrl = getAvatarUrl(sender?.avatar);

  const isSeen =
    isDm &&
    isOwn &&
    otherUserId &&
    status === "sent" &&
    isMessageReadBy(message, otherUserId);

  const reply = message.replyTo;

  // Group reactions for visual badges
  const reactionCounts = useMemo(() => {
    if (!message.reactions || message.reactions.length === 0) return [];
    const map: Record<string, { count: number; users: string[] }> = {};
    for (const r of message.reactions) {
      if (!map[r.emoji]) {
        map[r.emoji] = { count: 0, users: [] };
      }
      map[r.emoji].count++;
      const userName = getUserDisplayName(
        typeof r.userId === 'object' ? r.userId : null
      );
      map[r.emoji].users.push(userName);
    }
    return Object.entries(map).map(([emoji, details]) => ({
      emoji,
      ...details,
    }));
  }, [message.reactions]);

  const handleReact = async (emoji: string) => {
    try {
      const response = await reactToMessage(message._id, emoji);
      if (response?.data?.message) {
        useChatStore.getState().onMessageReacted(response.data.message);
      }
    } catch {
      toast.error("Failed to update reaction");
    }
  };

  const handleDelete = async () => {
    if (status === "error") {
      useChatStore
        .getState()
        .removeLocalMessage(message.conversationId, message.localId);
      return;
    }

    try {
      const response = await deleteMessage(message._id);
      if (response?.data?.message) {
        useChatStore.getState().onMessageDeleted(response.data.message);
      }
      toast.success("Message deleted successfully");
    } catch {
      toast.error("Failed to delete message");
    }
  };

  const handleScrollToReply = () => {
    if (!reply?._id) return;
    const element = document.getElementById(`msg-${reply._id}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      const bubble = element.querySelector(".msg-bubble-card");
      if (bubble) {
        bubble.classList.add("ring-4", "ring-primary/45", "scale-[1.02]");
        setTimeout(() => {
          bubble.classList.remove("ring-4", "ring-primary/45", "scale-[1.02]");
        }, 1500);
      }
    } else {
      toast.error("Original message not found in history");
    }
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          id={`msg-${message._id}`}
          className={cn("flex gap-2 scroll-mt-20", isOwn ? "flex-row-reverse" : "flex-row")}
        >
          {!isOwn && (
            <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={senderName}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(sender?.name)
              )}
            </div>
          )}

          <div
            className={cn(
              "flex max-w-[min(72vw,32rem)] flex-col gap-1",
              isOwn ? "items-end" : "items-start"
            )}
          >
            {showSender && !isOwn && (
              <span className="px-1 text-xs font-medium text-muted-foreground">
                {senderName}
              </span>
            )}

            <div
              className={cn(
                "msg-bubble-card overflow-hidden rounded-2xl shadow-sm transition-all duration-300",
                isOwn
                  ? "rounded-br-md bg-primary text-primary-foreground"
                  : "rounded-bl-md border border-border/50 bg-card"
              )}
            >
              {message.isDeleted ? (
                <p className="px-4 py-2.5 italic opacity-60 text-xs">
                  This message was deleted
                </p>
              ) : (
                <>
                  {reply && (
                    <MessageReplyCard
                      reply={reply}
                      isOwn={isOwn}
                      onScrollToReply={handleScrollToReply}
                    />
                  )}

                  {message.attachments && message.attachments.length > 0 && (
                    <MessageAttachments
                      attachments={message.attachments}
                      isOwn={isOwn}
                      isSending={status === "sending"}
                      progress={progress}
                    />
                  )}

                  {message.text && (
                    <p
                      className={cn(
                        "px-4 py-2.5 leading-relaxed wrap-break-word whitespace-pre-wrap",
                        !isOwn && "text-card-foreground"
                      )}
                    >
                      {message.text}
                    </p>
                  )}
                </>
              )}
            </div>

            <MessageStatusBar
              message={message}
              isOwn={isOwn}
              isDm={isDm}
              isSeen={!!isSeen}
              status={status}
              progress={progress}
              onCancelUpload={
                status === "sending"
                  ? () =>
                      useChatStore
                        .getState()
                        .cancelMessageSend(message.conversationId, message.localId)
                  : undefined
              }
              onRetryFailed={
                status === "error"
                  ? () =>
                      void useChatStore
                        .getState()
                        .retryMessageSend(message.conversationId, message.localId)
                  : undefined
              }
              onDeleteFailed={
                status === "error" ? () => void handleDelete() : undefined
              }
            />

            {reactionCounts.length > 0 && !message.isDeleted && (
              <ReactionBadges
                reactions={reactionCounts}
                isOwn={isOwn}
                onReact={(emoji) => void handleReact(emoji)}
              />
            )}
          </div>
        </div>
      </ContextMenuTrigger>

      <MessageContextMenuContent
        message={message}
        isOwn={isOwn}
        isDm={isDm}
        status={status}
        participants={participants}
        onReply={onReply}
        onReact={(emoji) => void handleReact(emoji)}
        onEdit={onEdit ? () => onEdit(message as PopulatedMessage) : undefined}
        onDelete={() => void handleDelete()}
        onCopy={() => {
          void navigator.clipboard.writeText(message.text ?? "");
          toast.success("Text copied to clipboard");
        }}
      />
    </ContextMenu>
  );
}
