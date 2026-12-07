import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Ban,
  Copy,
  Edit,
  Eye,
  MoreHorizontal,
  Reply,
  RotateCcw,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useMessageActions } from "@/hooks/use-message-actions";
import { getAttachmentKind } from "@/lib/attachment-utils";
import {
  DELETED_USER_NAME,
  getSenderColorVar,
  getUserDisplayName,
} from "@/lib/chat-utils";
import {
  parseMessageTextSegments,
  type MessageGroupPosition,
} from "@/lib/message-stream-utils";
import { isMessageReadBy } from "@/lib/message-utils";
import { cn } from "@/lib/utils";
import { MessageContextMenuContent } from "@/pages/dashboard/components/message-context-menu";
import { MessageReplyCard } from "@/pages/dashboard/components/message-reply-card";
import { MessageStatusBar } from "@/pages/dashboard/components/message-status-bar";
import { ReactionChip } from "@/pages/dashboard/components/reaction-chip";
import { ReactionPicker } from "@/pages/dashboard/components/reaction-picker";
import { SeenByModal } from "@/pages/dashboard/components/seen-by-modal";
import { useChatStore } from "@/store/chat";
import type {
  MessageWithStatus,
  PopulatedMessage,
  PublicUser,
} from "@/types/chat";
import { MessageAttachments } from "./components/message-attachments";

export type OpenMediaRequest = {
  mediaId: string;
  triggerEl: HTMLElement | null;
};

type MessageBubbleProps = {
  message: PopulatedMessage | MessageWithStatus;
  currentUser?: PublicUser;
  currentUserId?: string;
  isOwn: boolean;
  showSender?: boolean;
  showAvatar?: boolean;
  groupPosition?: MessageGroupPosition;
  isDm?: boolean;
  otherUserId?: string;
  onReply?: (message: PopulatedMessage) => void;
  onEdit?: (message: PopulatedMessage) => void;
  onOpenMedia?: (request: OpenMediaRequest) => void;
  participants?: (PublicUser | null)[];
};

function getBubbleCornerClasses(
  isOwn: boolean,
  position: MessageGroupPosition
): string {
  if (isOwn) {
    switch (position) {
      case "first":
        return "rounded-2xl rounded-br-md";
      case "middle":
        return "rounded-2xl rounded-tr-md rounded-br-md";
      case "last":
        return "rounded-2xl rounded-tr-md";
      default:
        return "rounded-2xl rounded-br-sm";
    }
  }
  switch (position) {
    case "first":
      return "rounded-2xl rounded-bl-md";
    case "middle":
      return "rounded-2xl rounded-tl-md rounded-bl-md";
    case "last":
      return "rounded-2xl rounded-tl-md";
    default:
      return "rounded-2xl rounded-bl-sm";
  }
}

function MessageBubbleComponent({
  message,
  currentUser,
  currentUserId = "",
  isOwn,
  showSender = false,
  showAvatar = !isOwn,
  groupPosition = "single",
  isDm = false,
  otherUserId,
  onReply,
  onEdit,
  onOpenMedia,
  participants,
}: MessageBubbleProps) {
  const status = "status" in message ? message.status : "sent";
  const progress = "progress" in message ? message.progress : undefined;
  const sender = message.senderId;
  const senderName = getUserDisplayName(sender);
  const isDeletedSender = !sender || senderName === DELETED_USER_NAME;
  const resolvedUserId = currentUser?._id ?? currentUserId;
  const effectiveCurrentUser: PublicUser | null =
    currentUser ??
    (resolvedUserId
      ? {
          _id: resolvedUserId,
          name: "You",
          email: "",
          username: "",
        }
      : null);

  const [reactPopoverOpen, setReactPopoverOpen] = useState(false);
  const [reactPickerExpanded, setReactPickerExpanded] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [seenByOpen, setSeenByOpen] = useState(false);

  const msgRowRef = useRef<HTMLDivElement | null>(null);
  const reactTriggerRef = useRef<HTMLButtonElement | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clickGuardCleanupRef = useRef<(() => void) | null>(null);
  const pointerOriginRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);
  const lastTouchTapRef = useRef<{
    time: number;
    x: number;
    y: number;
  } | null>(null);
  const touchTapStartRef = useRef<{
    pointerId: number;
    time: number;
    canDoubleTap: boolean;
  } | null>(null);
  const pendingDoubleTapRef = useRef<{ pointerId: number } | null>(null);
  const suppressNextClickRef = useRef(false);
  const touchLongPressActiveRef = useRef(false);
  const isLongPressDisabled = Boolean(
    message.isDeleted || message.isSystem || status === "sending"
  );
  const longPressStateRef = useRef({
    disabled: isLongPressDisabled,
    mobileSheetOpen,
  });

  useEffect(() => {
    longPressStateRef.current = {
      disabled: isLongPressDisabled,
      mobileSheetOpen,
    };
  }, [isLongPressDisabled, mobileSheetOpen]);

  const isSeen =
    isDm &&
    isOwn &&
    Boolean(otherUserId) &&
    status === "sent" &&
    isMessageReadBy(message, otherUserId!);

  const reply = message.replyTo;

  const textSegments = useMemo(
    () => (message.text ? parseMessageTextSegments(message.text) : []),
    [message.text]
  );

  const hasVisibleReactions = Boolean(
    !message.isDeleted &&
      !message.isSystem &&
      message.reactions?.some((r) => Boolean(r?.emoji))
  );

  const { toggleReaction, removeMessage } = useMessageActions();

  const handleReact = (emoji: string) => {
    setReactPopoverOpen(false);
    setReactPickerExpanded(false);
    setMobileSheetOpen(false);
    if (!effectiveCurrentUser || message.isDeleted || message.isSystem) return;
    void toggleReaction({
      conversationId: message.conversationId,
      messageId: message._id,
      emoji,
      currentUser: effectiveCurrentUser,
    });
  };

  const handleReactRef = useRef(handleReact);
  useEffect(() => {
    handleReactRef.current = handleReact;
  });

  const handleDelete = () => {
    setActionsMenuOpen(false);
    setMobileSheetOpen(false);
    void removeMessage(message, status);
  };

  const handleCancelUpload = () => {
    useChatStore
      .getState()
      .cancelMessageSend(message.conversationId, message.localId);
  };

  const handleRetryFailed = () => {
    void useChatStore
      .getState()
      .retryMessageSend(message.conversationId, message.localId);
  };

  const handleCopy = () => {
    setActionsMenuOpen(false);
    setMobileSheetOpen(false);
    void navigator.clipboard.writeText(message.text ?? "");
    toast.success("Text copied to clipboard");
  };

  const handleScrollToReply = () => {
    if (!reply?._id) return;
    const element = document.getElementById(`msg-${reply._id}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      const bubble = element.querySelector(".msg-bubble-card");
      if (bubble) {
        bubble.classList.remove("reply-highlight-flash");
        void (bubble as HTMLElement).offsetWidth;
        bubble.classList.add("reply-highlight-flash");
        setTimeout(() => {
          bubble.classList.remove("reply-highlight-flash");
        }, 1500);
      }
    } else {
      toast.error("Original message not found in history");
    }
  };

  useEffect(() => {
    const el = msgRowRef.current;
    if (!el) return;

    const clearLongPress = () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      pointerOriginRef.current = null;
    };

    const clearClickGuard = () => {
      clickGuardCleanupRef.current?.();
      clickGuardCleanupRef.current = null;
    };

    const armPostLongPressClickGuard = () => {
      clearClickGuard();
      const cleanup = () => {
        document.removeEventListener("click", handleDocClick, true);
        document.removeEventListener("pointerdown", handleDocPointerDown, true);
        if (clickGuardCleanupRef.current === cleanup) {
          clickGuardCleanupRef.current = null;
        }
      };
      const handleDocClick = (clickEvent: MouseEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        cleanup();
      };
      const handleDocPointerDown = () => {
        // Real next tap cancels the guard immediately so Sheet actions work cleanly
        cleanup();
      };
      document.addEventListener("click", handleDocClick, true);
      document.addEventListener("pointerdown", handleDocPointerDown, true);
      clickGuardCleanupRef.current = cleanup;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch" && event.pointerType !== "pen") {
        touchLongPressActiveRef.current = false;
        return;
      }
      suppressNextClickRef.current = false;
      clearClickGuard();
      touchLongPressActiveRef.current = true;
      if (pointerEndTimerRef.current) {
        clearTimeout(pointerEndTimerRef.current);
        pointerEndTimerRef.current = null;
      }
      if (longPressStateRef.current.disabled || !event.isPrimary) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, audio, video, [role='slider'], [data-no-longpress]")) return;

      const isDoubleTapBlocked = Boolean(
        target?.closest("a, button, audio, video, input, [role='slider'], [data-no-longpress]")
      );
      const isTouchInput = event.pointerType === "touch";

      if (isTouchInput && !isDoubleTapBlocked && lastTouchTapRef.current) {
        const prev = lastTouchTapRef.current;
        const dt = Date.now() - prev.time;
        const dist = Math.hypot(event.clientX - prev.x, event.clientY - prev.y);
        if (dt <= 280 && dist <= 24) {
          clearLongPress();
          pointerOriginRef.current = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
          };
          touchTapStartRef.current = null;
          pendingDoubleTapRef.current = { pointerId: event.pointerId };
          return;
        }
      }

      pendingDoubleTapRef.current = null;
      touchTapStartRef.current = isTouchInput
        ? {
            pointerId: event.pointerId,
            time: Date.now(),
            canDoubleTap: !isDoubleTapBlocked,
          }
        : null;

      clearLongPress();
      pointerOriginRef.current = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
      longPressTimerRef.current = setTimeout(() => {
        longPressTimerRef.current = null;
        touchTapStartRef.current = null;
        lastTouchTapRef.current = null;
        suppressNextClickRef.current = true;
        armPostLongPressClickGuard();
        setMobileSheetOpen(true);
      }, 450);
    };

    const onPointerMove = (event: PointerEvent) => {
      const origin = pointerOriginRef.current;
      if (!origin || origin.pointerId !== event.pointerId) return;
      const dx = Math.abs(event.clientX - origin.x);
      const dy = Math.abs(event.clientY - origin.y);
      if (dx > 10 || dy > 10) {
        clearLongPress();
        touchTapStartRef.current = null;
        pendingDoubleTapRef.current = null;
        lastTouchTapRef.current = null;
      }
    };

    const onPointerEnd = (event: PointerEvent) => {
      clearLongPress();
      if (
        event.type === "pointerup" &&
        pendingDoubleTapRef.current?.pointerId === event.pointerId
      ) {
        pendingDoubleTapRef.current = null;
        lastTouchTapRef.current = null;
        touchTapStartRef.current = null;
        suppressNextClickRef.current = true;
        handleReactRef.current("❤️");
      } else if (
        event.type === "pointerup" &&
        touchTapStartRef.current?.pointerId === event.pointerId
      ) {
        const tapStart = touchTapStartRef.current;
        touchTapStartRef.current = null;
        if (
          tapStart.canDoubleTap &&
          !longPressStateRef.current.mobileSheetOpen &&
          Date.now() - tapStart.time < 260
        ) {
          lastTouchTapRef.current = {
            time: Date.now(),
            x: event.clientX,
            y: event.clientY,
          };
        } else {
          lastTouchTapRef.current = null;
        }
      } else {
        touchTapStartRef.current = null;
        pendingDoubleTapRef.current = null;
        if (event.type === "pointercancel") {
          lastTouchTapRef.current = null;
        }
      }

      if (clickGuardCleanupRef.current) {
        const disarmTimer = setTimeout(() => {
          clearClickGuard();
        }, 350);
        const prevCleanup = clickGuardCleanupRef.current;
        clickGuardCleanupRef.current = () => {
          clearTimeout(disarmTimer);
          prevCleanup();
        };
      }
      if (pointerEndTimerRef.current) {
        clearTimeout(pointerEndTimerRef.current);
      }
      pointerEndTimerRef.current = setTimeout(() => {
        pointerEndTimerRef.current = null;
        if (!longPressStateRef.current.mobileSheetOpen) {
          touchLongPressActiveRef.current = false;
        }
      }, 300);
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerEnd);
    el.addEventListener("pointercancel", onPointerEnd);

    return () => {
      clearLongPress();
      clearClickGuard();
      if (pointerEndTimerRef.current) {
        clearTimeout(pointerEndTimerRef.current);
        pointerEndTimerRef.current = null;
      }
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerEnd);
      el.removeEventListener("pointercancel", onPointerEnd);
    };
  }, []);

  const handleClickCapture = (event: React.MouseEvent) => {
    if (suppressNextClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressNextClickRef.current = false;
    }
  };

  const handleContextMenu = (event: React.MouseEvent) => {
    if (touchLongPressActiveRef.current || mobileSheetOpen) {
      event.preventDefault();
    }
  };

  const attachments = message.attachments ?? [];
  const hasAttachments = attachments.length > 0;
  const hasImageOnlyMedia =
    !message.isDeleted &&
    !message.text &&
    hasAttachments &&
    attachments.every(
      (a) => getAttachmentKind(a.type, a.url) === "image"
    );

  const useOverlayTimestamp = hasImageOnlyMedia && status !== "error";

  const senderHue = getSenderColorVar(sender?._id, senderName);
  const canEdit = Boolean(isOwn && !message.isDeleted && status === "sent" && message.text && onEdit);
  const canDelete = Boolean(isOwn && !message.isDeleted && (status === "sent" || status === "error"));
  const canReply = Boolean(onReply && status !== "sending" && !message.isDeleted);
  const showDesktopBar =
    !message.isDeleted && status !== "sending";

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild disabled={mobileSheetOpen}>
          <div
            ref={msgRowRef}
            id={`msg-${message._id}`}
            data-message-id={message._id}
            onClickCapture={handleClickCapture}
            onContextMenu={handleContextMenu}
            className={cn(
              "group/msg relative flex scroll-mt-20 items-end gap-2",
              isOwn ? "flex-row-reverse" : "flex-row"
            )}
          >
            {!isOwn && (
              <div className="w-8 shrink-0">
                {showAvatar && (
                  <UserAvatar user={sender} size="sm" className="mb-0.5" />
                )}
              </div>
            )}

            <div
              className={cn(
                "flex max-w-[min(80vw,32rem)] min-w-0 flex-col",
                isOwn ? "items-end" : "items-start"
              )}
            >
              {showSender && !isOwn && (
                <span
                  className={cn(
                    "mb-1 px-1 text-xs font-semibold",
                    isDeletedSender && "italic"
                  )}
                  style={{ color: senderHue }}
                >
                  {senderName}
                </span>
              )}

              <div
                className={cn(
                  "flex items-center gap-1.5",
                  isOwn ? "flex-row-reverse" : "flex-row"
                )}
              >
                <div
                  className={cn(
                    "msg-bubble-card relative min-w-0 touch-manipulation overflow-hidden border shadow-2xs transition-shadow duration-150 motion-reduce:transition-none",
                    getBubbleCornerClasses(isOwn, groupPosition),
                    status === "error"
                      ? "border-destructive/60 bg-destructive-soft/30 text-foreground"
                      : isOwn
                        ? "border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] text-[var(--bubble-sent-foreground)]"
                        : "border-[var(--bubble-received-border)] bg-[var(--bubble-received)] text-[var(--bubble-received-foreground)]"
                  )}
                >
                  {message.isDeleted ? (
                    <div className="px-3.5 py-2">
                      <p
                        className={cn(
                          "flex items-center gap-1.5 text-xs italic",
                          isOwn
                            ? "text-[var(--bubble-sent-muted)]"
                            : "text-[var(--bubble-received-muted)]"
                        )}
                      >
                        <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>This message was deleted</span>
                      </p>
                      <div className="mt-1 flex justify-end">
                        <MessageStatusBar
                          message={message}
                          isOwn={isOwn}
                          isDm={isDm}
                          isSeen={false}
                          status={status}
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      {reply && (
                        <MessageReplyCard
                          reply={reply}
                          isOwn={isOwn}
                          isGroup={showSender}
                          onScrollToReply={handleScrollToReply}
                        />
                      )}

                      {hasAttachments && (
                        <MessageAttachments
                          messageId={message._id}
                          attachments={attachments}
                          isOwn={isOwn}
                          isSending={status === "sending"}
                          progress={progress}
                          onOpenMedia={onOpenMedia}
                        />
                      )}

                      {message.text && (
                        <div
                          className={cn(
                            "px-3.5 pb-1.5 text-[14.5px] leading-relaxed",
                            hasAttachments || reply ? "pt-1.5" : "pt-2"
                          )}
                        >
                          <p className="wrap-break-word whitespace-pre-wrap">
                            {textSegments.map((seg, idx) =>
                              seg.kind === "link" ? (
                                <a
                                  key={`${idx}-${seg.href}`}
                                  href={seg.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={cn(
                                    "rounded-xs break-all underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                    isOwn
                                      ? "font-medium text-[var(--link-sent)] focus-visible:ring-offset-[var(--bubble-sent)]"
                                      : "text-[var(--link-received)] focus-visible:ring-offset-[var(--bubble-received)]"
                                  )}
                                >
                                  {seg.label}
                                </a>
                              ) : (
                                <span key={idx}>{seg.value}</span>
                              )
                            )}
                          </p>
                        </div>
                      )}

                      {useOverlayTimestamp ? (
                        <div
                          className={cn(
                            "pointer-events-auto absolute right-2.5 z-10",
                            hasVisibleReactions ? "bottom-4" : "bottom-2.5"
                          )}
                        >
                          <MessageStatusBar
                            message={message}
                            isOwn={isOwn}
                            isDm={isDm}
                            isSeen={Boolean(isSeen)}
                            status={status}
                            progress={progress}
                            overlay
                            onCancelUpload={
                              status === "sending" ? handleCancelUpload : undefined
                            }
                          />
                        </div>
                      ) : (
                        <div
                          className={cn(
                            "px-3.5 pt-0.5",
                            hasVisibleReactions ? "pb-3.5" : "pb-1.5"
                          )}
                        >
                          <MessageStatusBar
                            message={message}
                            isOwn={isOwn}
                            isDm={isDm}
                            isSeen={Boolean(isSeen)}
                            status={status}
                            progress={progress}
                            onCancelUpload={
                              status === "sending" ? handleCancelUpload : undefined
                            }
                          />
                        </div>
                      )}

                      {status === "error" && (
                        <div className="flex items-center justify-between gap-3 border-t border-destructive/25 bg-destructive-soft px-3 py-1.5 text-xs text-destructive-soft-foreground">
                          <span className="font-medium">Failed to send</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Retry send"
                              onClick={handleRetryFailed}
                              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold underline-offset-2 hover:bg-destructive/10 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              Retry
                            </button>
                            <button
                              type="button"
                              onClick={handleDelete}
                              aria-label="Remove failed message"
                              className="inline-flex items-center rounded-md p-1 hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {showDesktopBar && (
                  <div
                    className={cn(
                      "msg-hover-actions hidden shrink-0 items-center gap-0.5 rounded-full border border-border bg-card/95 p-0.5 shadow-sm backdrop-blur-xs transition-opacity duration-150 motion-reduce:transition-none md:flex",
                      reactPopoverOpen || actionsMenuOpen
                        ? "opacity-100"
                        : "pointer-events-none opacity-0 group-focus-within/msg:pointer-events-auto group-focus-within/msg:opacity-100 group-hover/msg:pointer-events-auto group-hover/msg:opacity-100"
                    )}
                  >
                    <Popover
                      open={reactPopoverOpen}
                      onOpenChange={(open) => {
                        setReactPopoverOpen(open);
                        if (!open) setReactPickerExpanded(false);
                      }}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          ref={reactTriggerRef}
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Add reaction"
                          className="h-7 w-7 rounded-full text-muted-foreground hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <SmilePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        side="top"
                        align={isOwn ? "end" : "start"}
                        sideOffset={8}
                        collisionPadding={{ top: 72, left: 12, right: 12, bottom: 16 }}
                        onCloseAutoFocus={(event) => {
                          event.preventDefault();
                          reactTriggerRef.current?.focus();
                        }}
                        aria-label="React to message"
                        className={cn(
                          "border border-border shadow-lg transition-[border-radius,width] duration-150 motion-reduce:transition-none",
                          reactPickerExpanded
                            ? "w-[min(23rem,calc(100vw-24px))] rounded-2xl p-2.5"
                            : "w-auto rounded-full px-1.5 py-1"
                        )}
                      >
                        <ReactionPicker
                          reactions={message.reactions}
                          currentUserId={resolvedUserId}
                          onReact={handleReact}
                          variant="pill"
                          expanded={reactPickerExpanded}
                          onExpandedChange={setReactPickerExpanded}
                          onClose={() => {
                            setReactPopoverOpen(false);
                            setReactPickerExpanded(false);
                          }}
                        />
                      </PopoverContent>
                    </Popover>

                    {canReply && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Reply to message"
                        onClick={() => onReply?.(message as PopulatedMessage)}
                        className="h-7 w-7 rounded-full text-muted-foreground hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Reply className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    )}

                    <DropdownMenu
                      modal={false}
                      open={actionsMenuOpen}
                      onOpenChange={setActionsMenuOpen}
                    >
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Message actions"
                          className="h-7 w-7 rounded-full text-muted-foreground hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align={isOwn ? "end" : "start"}
                        className="w-44"
                      >
                        {canReply && (
                          <DropdownMenuItem
                            onSelect={() =>
                              onReply?.(message as PopulatedMessage)
                            }
                          >
                            <Reply className="h-4 w-4" aria-hidden="true" />
                            Reply
                          </DropdownMenuItem>
                        )}
                        {!isDm && status === "sent" && (
                          <DropdownMenuItem
                            onSelect={() =>
                              requestAnimationFrame(() => setSeenByOpen(true))
                            }
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                            Seen by...
                          </DropdownMenuItem>
                        )}
                        {message.text && (
                          <DropdownMenuItem onSelect={handleCopy}>
                            <Copy className="h-4 w-4" aria-hidden="true" />
                            Copy text
                          </DropdownMenuItem>
                        )}
                        {canEdit && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() =>
                                onEdit?.(message as PopulatedMessage)
                              }
                            >
                              <Edit className="h-4 w-4" aria-hidden="true" />
                              Edit message
                            </DropdownMenuItem>
                          </>
                        )}
                        {canDelete && (
                          <>
                            {!canEdit && <DropdownMenuSeparator />}
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={handleDelete}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                              Delete message
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )}
              </div>

              {!message.isDeleted && !message.isSystem && (
                <ReactionChip
                  reactions={message.reactions}
                  currentUserId={resolvedUserId}
                  isOwn={isOwn}
                  onToggleOwnReaction={handleReact}
                />
              )}
            </div>
          </div>
        </ContextMenuTrigger>

        <MessageContextMenuContent
          message={message}
          currentUserId={resolvedUserId}
          isOwn={isOwn}
          isDm={isDm}
          status={status}
          onReply={onReply}
          onReact={handleReact}
          onOpenSeenBy={() => requestAnimationFrame(() => setSeenByOpen(true))}
          onEdit={onEdit ? () => onEdit(message as PopulatedMessage) : undefined}
          onDelete={handleDelete}
          onCopy={handleCopy}
        />
      </ContextMenu>

      {mobileSheetOpen && (
        <Sheet
          open={mobileSheetOpen}
          onOpenChange={(open) => {
            setMobileSheetOpen(open);
            if (!open) touchLongPressActiveRef.current = false;
          }}
        >
          <SheetContent
            side="bottom"
            showCloseButton={false}
            aria-label="Message actions"
            className="rounded-t-3xl border-t border-border bg-popover px-3 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            <SheetHeader className="flex-row items-center justify-between px-1 pt-0 pb-1.5 text-left">
              <SheetTitle className="text-sm font-semibold">
                Message options
              </SheetTitle>
              <SheetClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close"
                  className="h-11 w-11 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span className="sr-only">Close</span>
                </Button>
              </SheetClose>
              <SheetDescription className="sr-only">
                React, reply, inspect read receipts, copy, edit, or delete this message.
              </SheetDescription>
            </SheetHeader>

            <ReactionPicker
              reactions={message.reactions}
              currentUserId={resolvedUserId}
              onReact={handleReact}
              onClose={() => setMobileSheetOpen(false)}
              variant="sheet"
            />

            <div className="mt-2 space-y-1 border-t border-border pt-2">
              {canReply && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileSheetOpen(false);
                    onReply?.(message as PopulatedMessage);
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Reply className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <span>Reply</span>
                </button>
              )}
              {!isDm && status === "sent" && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileSheetOpen(false);
                    setSeenByOpen(true);
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Eye className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <span>Seen by...</span>
                </button>
              )}
              {message.text && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Copy className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <span>Copy text</span>
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileSheetOpen(false);
                    onEdit?.(message as PopulatedMessage);
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Edit className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <span>Edit message</span>
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-destructive/25 bg-destructive-soft px-3 py-2 text-left text-sm font-medium text-destructive-soft-foreground hover:bg-destructive-soft/80 focus-visible:ring-2 focus-visible:ring-destructive/40 focus-visible:outline-none"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Delete message</span>
                </button>
              )}
            </div>
          </SheetContent>
        </Sheet>
      )}

      {seenByOpen && (
        <SeenByModal
          open={seenByOpen}
          onOpenChange={setSeenByOpen}
          readBy={message.readBy}
          participants={participants}
        />
      )}
    </>
  );
}

function sameParticipantsList(
  prev?: (PublicUser | null)[],
  next?: (PublicUser | null)[]
): boolean {
  if (prev === next) return true;
  if (!prev || !next || prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i += 1) {
    const a = prev[i];
    const b = next[i];
    if (a === b) continue;
    if (!a || !b) return false;
    if (a._id !== b._id || a.name !== b.name || a.avatar !== b.avatar) {
      return false;
    }
  }
  return true;
}

function areMessageBubblePropsEqual(
  prev: MessageBubbleProps,
  next: MessageBubbleProps
): boolean {
  return (
    prev.message === next.message &&
    prev.currentUserId === next.currentUserId &&
    prev.currentUser?._id === next.currentUser?._id &&
    prev.currentUser?.name === next.currentUser?.name &&
    prev.currentUser?.avatar === next.currentUser?.avatar &&
    prev.isOwn === next.isOwn &&
    prev.showSender === next.showSender &&
    prev.showAvatar === next.showAvatar &&
    prev.groupPosition === next.groupPosition &&
    prev.isDm === next.isDm &&
    prev.otherUserId === next.otherUserId &&
    prev.onReply === next.onReply &&
    prev.onEdit === next.onEdit &&
    prev.onOpenMedia === next.onOpenMedia &&
    (prev.isDm || sameParticipantsList(prev.participants, next.participants))
  );
}

export const MessageBubble = memo(MessageBubbleComponent, areMessageBubblePropsEqual);
MessageBubble.displayName = "MessageBubble";
