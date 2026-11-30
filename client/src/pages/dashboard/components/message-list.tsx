import React from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useChatStore } from "@/store/chat";
import { usePresenceStore } from "@/store/presence";
import { MessageBubble } from "@/pages/dashboard/message-bubble";
import { TypingIndicator } from "@/pages/dashboard/components/typing-indicator";
import type { PopulatedMessage, PublicUser } from "@/types/chat";

type MessageListProps = {
  conversationId: string;
  currentUser: PublicUser;
  isGroup: boolean;
  isDm: boolean;
  otherUserId?: string;
  onReply: (msg: PopulatedMessage) => void;
  onEdit: (msg: PopulatedMessage) => void;
  scrollRef: React.RefObject<HTMLDivElement>;
  bottomRef: React.RefObject<HTMLDivElement>;
  participants: (PublicUser | null)[];
};

export function MessageList({
  conversationId,
  currentUser,
  isGroup,
  isDm,
  otherUserId,
  onReply,
  onEdit,
  scrollRef,
  bottomRef,
  participants,
}: MessageListProps) {
  const messageSlice = useChatStore((s) => s.messages[conversationId]);

  const typingByConversation = usePresenceStore((s) => s.typingByConversation);

  const typingRecord = typingByConversation[conversationId] ?? {};

  const typingUsers = Object.keys(typingRecord)
    .filter((uid) => uid !== currentUser._id && typingRecord[uid])
    .map((uid) =>
      participants.find((p): p is PublicUser => Boolean(p) && p!._id === uid)
    )
    .filter((u): u is PublicUser => Boolean(u));

  const messages = messageSlice?.messages ?? [];

  const handleLoadMore = async () => {
    if (!messageSlice || !scrollRef.current) return;

    const el = scrollRef.current;

    const prevHeight = el.scrollHeight;
    const prevTop = el.scrollTop;

    const added = await messageSlice.loadMoreMessages();

    if (added > 0) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight - prevHeight + prevTop;
      });
    }
  };

  return (
    <div
      ref={scrollRef}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background px-4 py-4"
    >
      {messageSlice?.hasMore && (
        <div className="mb-4 flex justify-center">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full bg-background/80 backdrop-blur-sm"
            disabled={messageSlice.isLoadingMore}
            onClick={() => void handleLoadMore()}
          >
            {messageSlice.isLoadingMore ? (
              <>
                <Spinner className="mr-2" />
                Loading...
              </>
            ) : (
              "Load older messages"
            )}
          </Button>
        </div>
      )}

      {!messageSlice && (
        <div className="flex justify-center py-16">
          <Spinner className="size-6 text-muted-foreground" />
        </div>
      )}

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
        {messages.map((message) => (
          <MessageBubble
            key={message.localId || message._id}
            message={message}
            isOwn={Boolean(
              message.senderId?._id && message.senderId._id === currentUser._id
            )}
            showSender={isGroup}
            isDm={isDm}
            otherUserId={otherUserId}
            onReply={onReply}
            onEdit={onEdit}
            participants={participants}
          />
        ))}

        <TypingIndicator typingUsers={typingUsers} isGroup={isGroup} />
      </div>

      <div ref={bottomRef} className="h-px shrink-0" />
    </div>
  );
}
