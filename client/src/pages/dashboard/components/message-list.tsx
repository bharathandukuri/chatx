import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  classifyTailAppend,
  computePreservedScrollTop,
  getMessageScrollKey,
  isNearBottom,
} from "@/lib/scroll-utils";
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
  participants: (PublicUser | null)[];
};

const EMPTY_MESSAGES: PopulatedMessage[] = [];

export function MessageList({
  conversationId,
  currentUser,
  isGroup,
  isDm,
  otherUserId,
  onReply,
  onEdit,
  participants,
}: MessageListProps) {
  const messageSlice = useChatStore((s) => s.messages[conversationId]);
  const loadMoreMessages = useChatStore((s) => s.loadMoreMessages);
  const typingRecord = usePresenceStore(
    (s) => s.typingByConversation[conversationId]
  );

  const messages = messageSlice?.messages ?? EMPTY_MESSAGES;

  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevFirstKeyRef = useRef<string | null>(null);
  const prevLastKeyRef = useRef<string | null>(null);
  const pendingPrependRef = useRef<{
    scrollHeight: number;
    scrollTop: number;
  } | null>(null);
  const isNearBottomRef = useRef(true);

  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [unreadWhileScrolledUp, setUnreadWhileScrolledUp] = useState(0);
  const [trackedTailKey, setTrackedTailKey] = useState<string | null>(() =>
    messages.length > 0 ? getMessageScrollKey(messages[messages.length - 1]) : null
  );

  const currentLastKey =
    messages.length > 0
      ? getMessageScrollKey(messages[messages.length - 1])
      : null;

  if (currentLastKey !== trackedTailKey) {
    const { appendedPeerCount, includesOwnSend } = classifyTailAppend(
      trackedTailKey,
      messages,
      currentUser._id
    );
    setTrackedTailKey(currentLastKey);

    if (trackedTailKey === null || !isScrolledUp || includesOwnSend) {
      setUnreadWhileScrolledUp(0);
      if (includesOwnSend) {
        setIsScrolledUp(false);
      }
    } else if (appendedPeerCount > 0) {
      setUnreadWhileScrolledUp((prev) => prev + appendedPeerCount);
    }
  }

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || messages.length === 0) return;

    const firstKey = getMessageScrollKey(messages[0]);
    const lastKey = getMessageScrollKey(messages[messages.length - 1]);
    const prevFirst = prevFirstKeyRef.current;
    const prevLast = prevLastKeyRef.current;

    prevFirstKeyRef.current = firstKey;
    prevLastKeyRef.current = lastKey;

    // Older history prepended at top: preserve exact viewport offset before paint
    if (pendingPrependRef.current && firstKey !== prevFirst) {
      const { scrollHeight: prevHeight, scrollTop: prevTop } =
        pendingPrependRef.current;
      pendingPrependRef.current = null;
      el.scrollTop = computePreservedScrollTop({
        prevScrollHeight: prevHeight,
        prevScrollTop: prevTop,
        nextScrollHeight: el.scrollHeight,
      });
      return;
    }

    // Initial conversation paint
    if (prevLast === null) {
      el.scrollTop = el.scrollHeight;
      isNearBottomRef.current = true;
      return;
    }

    // New message arrived at bottom: auto-scroll only when near bottom or self-sent
    if (lastKey !== prevLast) {
      const lastMsg = messages[messages.length - 1];
      const isOwnSend = lastMsg?.senderId?._id === currentUser._id;
      if (isOwnSend || isNearBottomRef.current) {
        isNearBottomRef.current = true;
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    }
  }, [messages, currentUser._id]);

  const typingUsers = useMemo(() => {
    const activeRecord = typingRecord ?? {};
    return Object.keys(activeRecord)
      .filter((uid) => uid !== currentUser._id && activeRecord[uid])
      .map((uid) =>
        participants.find(
          (p): p is PublicUser => Boolean(p) && p!._id === uid
        )
      )
      .filter((u): u is PublicUser => Boolean(u));
  }, [typingRecord, currentUser._id, participants]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = isNearBottom({
      scrollHeight: el.scrollHeight,
      scrollTop: el.scrollTop,
      clientHeight: el.clientHeight,
    });
    isNearBottomRef.current = nearBottom;

    if (nearBottom && isScrolledUp) {
      setIsScrolledUp(false);
      setUnreadWhileScrolledUp(0);
    } else if (!nearBottom && !isScrolledUp) {
      setIsScrolledUp(true);
    }
  };

  const handleScrollToLatest = () => {
    isNearBottomRef.current = true;
    setIsScrolledUp(false);
    setUnreadWhileScrolledUp(0);
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleLoadMore = async () => {
    if (!messageSlice || !scrollRef.current) return;

    const el = scrollRef.current;
    pendingPrependRef.current = {
      scrollHeight: el.scrollHeight,
      scrollTop: el.scrollTop,
    };

    const added = await loadMoreMessages(conversationId);
    if (added === 0) {
      pendingPrependRef.current = null;
    }
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain bg-chat-canvas px-4 py-4 [overflow-anchor:none]"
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

        <div className="mx-auto flex w-full max-w-[820px] flex-col gap-3">
          {messages.map((message) => (
            <MessageBubble
              key={message.localId || message._id}
              message={message}
              isOwn={Boolean(
                message.senderId?._id &&
                  message.senderId._id === currentUser._id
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

      {isScrolledUp && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={handleScrollToLatest}
          aria-label="Scroll to latest messages"
          className="absolute right-4 bottom-4 z-20 h-9 gap-1.5 rounded-full border border-border/60 bg-card/95 px-3 shadow-lg backdrop-blur-md hover:bg-card"
        >
          <ArrowDown className="h-4 w-4" />
          <span className="text-xs font-medium">Latest</span>
          {unreadWhileScrolledUp > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
              {unreadWhileScrolledUp > 99 ? "99+" : unreadWhileScrolledUp}
            </span>
          )}
        </Button>
      )}
    </div>
  );
}
