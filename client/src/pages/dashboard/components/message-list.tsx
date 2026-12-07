import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  buildMessageStreamEntries,
  collectConversationMedia,
} from "@/lib/message-stream-utils";
import {
  classifyTailAppend,
  computePreservedScrollTop,
  getMessageScrollKey,
  isNearBottom,
} from "@/lib/scroll-utils";
import { cn } from "@/lib/utils";
import { TypingIndicator } from "@/pages/dashboard/components/typing-indicator";
import {
  MessageBubble,
  type OpenMediaRequest,
} from "@/pages/dashboard/message-bubble";
import { useChatStore } from "@/store/chat";
import type { PopulatedMessage, PublicUser } from "@/types/chat";

const LazyMediaLightbox = lazy(
  () => import("@/pages/dashboard/components/media-lightbox")
);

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
  const liveIncomingAnnouncement = useChatStore(
    (s) => s.liveIncomingAnnouncement
  );

  const messages = messageSlice?.messages ?? EMPTY_MESSAGES;
  const unreadDivider = messageSlice?.unreadDivider ?? null;

  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevFirstKeyRef = useRef<string | null>(null);
  const prevLastKeyRef = useRef<string | null>(null);
  const pendingPrependRef = useRef<{
    scrollHeight: number;
    scrollTop: number;
  } | null>(null);
  const isNearBottomRef = useRef(true);
  const lightboxRestoreRef = useRef<HTMLElement | null>(null);

  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [unreadWhileScrolledUp, setUnreadWhileScrolledUp] = useState(0);
  const [hasOpenedLightbox, setHasOpenedLightbox] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(-1);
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

    if (prevLast === null) {
      el.scrollTop = el.scrollHeight;
      isNearBottomRef.current = true;
      return;
    }

    if (lastKey !== prevLast) {
      const lastMsg = messages[messages.length - 1];
      const isOwnSend = lastMsg?.senderId?._id === currentUser._id;
      if (isOwnSend || isNearBottomRef.current) {
        isNearBottomRef.current = true;
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    }
  }, [messages, currentUser._id]);

  const timelineEntries = useMemo(
    () =>
      buildMessageStreamEntries(messages, {
        currentUserId: currentUser._id,
        isGroup,
        unreadDivider,
      }),
    [messages, currentUser._id, isGroup, unreadDivider]
  );

  const conversationMedia = useMemo(
    () => collectConversationMedia(messages),
    [messages]
  );
  const conversationMediaRef = useRef(conversationMedia);
  useEffect(() => {
    conversationMediaRef.current = conversationMedia;
  }, [conversationMedia]);

  const handleOpenMedia = useCallback(({ mediaId, triggerEl }: OpenMediaRequest) => {
    const idx = conversationMediaRef.current.findIndex(
      (item) => item.id === mediaId
    );
    if (idx < 0) return;
    lightboxRestoreRef.current = triggerEl;
    setHasOpenedLightbox(true);
    setLightboxIndex(idx);
  }, []);

  const handleTypingStartVisible = useCallback(() => {
    if (isNearBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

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
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="message-live-announcer"
        className="sr-only"
      >
        {liveIncomingAnnouncement?.text ?? ""}
      </div>
      <div
        id="message-log"
        ref={scrollRef}
        tabIndex={-1}
        role="log"
        aria-label="Messages"
        aria-relevant="additions"
        onScroll={handleScroll}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain bg-chat-canvas px-3 py-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [overflow-anchor:none] md:px-5"
      >
        {messageSlice?.hasMore && (
          <div className="mb-4 flex justify-center">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full bg-card/90 backdrop-blur-xs"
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

        <div className="mx-auto flex w-full max-w-[820px] flex-col gap-0.5">
          {timelineEntries.map((entry, idx) => {
            if (entry.kind === "date") {
              return (
                <div
                  key={entry.id}
                  role="separator"
                  aria-label={entry.label}
                  className={cn("flex justify-center py-2", idx > 0 && "mt-1")}
                >
                  <span className="rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs">
                    {entry.label}
                  </span>
                </div>
              );
            }

            if (entry.kind === "unread-divider") {
              return (
                <div
                  key={entry.id}
                  role="separator"
                  aria-label={`${entry.count} new ${
                    entry.count === 1 ? "message" : "messages"
                  }`}
                  className="my-3 flex items-center gap-3"
                >
                  <div className="h-px flex-1 bg-primary/35" />
                  <span className="rounded-full border border-primary/25 bg-[var(--unread-pill-bg)] px-3 py-0.5 text-xs font-semibold text-[var(--bubble-quote-accent)] tabular-nums shadow-2xs">
                    {entry.count} new{" "}
                    {entry.count === 1 ? "message" : "messages"}
                  </span>
                  <div className="h-px flex-1 bg-primary/35" />
                </div>
              );
            }

            if (entry.kind === "system") {
              return (
                <div key={entry.id} className="my-2 flex justify-center">
                  <span className="rounded-full bg-muted px-3 py-1 text-center text-xs text-muted-foreground">
                    {entry.text}
                  </span>
                </div>
              );
            }

            const prevEntry = idx > 0 ? timelineEntries[idx - 1] : null;
            const startsCluster =
              (entry.groupPosition === "single" ||
                entry.groupPosition === "first") &&
              prevEntry?.kind === "message";

            const isOwn = Boolean(
              entry.message.senderId?._id &&
                entry.message.senderId._id === currentUser._id
            );

            return (
              <div
                key={entry.id}
                className={cn(startsCluster && "mt-2.5")}
              >
                <MessageBubble
                  message={entry.message}
                  currentUser={currentUser}
                  currentUserId={currentUser._id}
                  isOwn={isOwn}
                  showSender={entry.showSender}
                  showAvatar={entry.showAvatar}
                  groupPosition={entry.groupPosition}
                  isDm={isDm}
                  otherUserId={otherUserId}
                  onReply={onReply}
                  onEdit={onEdit}
                  onOpenMedia={handleOpenMedia}
                  participants={participants}
                />
              </div>
            );
          })}

          <TypingIndicator
            conversationId={conversationId}
            currentUserId={currentUser._id}
            isGroup={isGroup}
            participants={participants}
            onTypingStartVisible={handleTypingStartVisible}
          />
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
          className="absolute right-4 bottom-4 z-(--z-floating) h-9 gap-1.5 rounded-full border border-border bg-card/95 px-3 shadow-lg backdrop-blur-md hover:bg-card"
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-medium">Latest</span>
          {unreadWhileScrolledUp > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground tabular-nums">
              {unreadWhileScrolledUp > 99 ? "99+" : unreadWhileScrolledUp}
            </span>
          )}
        </Button>
      )}

      {hasOpenedLightbox && (
        <Suspense fallback={null}>
          <LazyMediaLightbox
            items={conversationMedia}
            activeIndex={lightboxIndex}
            onChangeIndex={setLightboxIndex}
            onClose={() => setLightboxIndex(-1)}
            restoreFocusRef={lightboxRestoreRef}
          />
        </Suspense>
      )}
    </div>
  );
}
