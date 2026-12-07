import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from "react";
import { UploadCloud } from "lucide-react";
import { useChatComposer } from "@/hooks/use-chat-composer";
import { useModalFocusTrap } from "@/hooks/use-focus-trap";
import { useIsXlViewport } from "@/hooks/use-media-query";
import { getOtherParticipant } from "@/lib/chat-utils";
import { isFileDragEvent } from "@/lib/composer-utils";
import { isInsideExternalDialog } from "@/lib/focus-trap";
import { shouldCloseDetailsOnResize } from "@/lib/layout-utils";
import { ChatHeader } from "@/pages/dashboard/components/chat-header";
import { EmptyChat } from "@/pages/dashboard/components/empty-chat";
import { MessageList } from "@/pages/dashboard/components/message-list";
import { ConversationDetailPanel } from "@/pages/dashboard/conversation-detail-panel";
import type {
  PopulatedConversation,
  PopulatedMessage,
  PublicUser,
} from "@/types/chat";
import { ChatInput } from "./chat-input";

type ChatWindowProps = {
  conversation: PopulatedConversation | null;
  currentUser: PublicUser | null;
  routeStatus?: "idle" | "loading" | "ready" | "not_found";
  hasConversations?: boolean;
  onBack?: () => void;
  onStartDm?: () => void;
  onCreateGroup?: () => void;
  onDetailOverlayChange?: (isOpen: boolean) => void;
  useH1Heading?: boolean;
};

export function ChatWindow({
  conversation,
  currentUser,
  routeStatus = "idle",
  hasConversations = true,
  onBack,
  onStartDm,
  onCreateGroup,
  onDetailOverlayChange,
  useH1Heading = false,
}: ChatWindowProps) {
  const [replyingTo, setReplyingTo] = useState<PopulatedMessage | null>(null);
  const [editingMessage, setEditingMessage] =
    useState<PopulatedMessage | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isClosingDetail, setIsClosingDetail] = useState(false);
  const closeDetailTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const detailPanelId = useId();
  const detailHeadingId = useId();
  const detailPanelRef = useRef<HTMLElement | null>(null);
  const detailTriggerRef = useRef<HTMLButtonElement | null>(null);
  const isXlViewport = useIsXlViewport();
  const prevIsXlRef = useRef(isXlViewport);
  const isModalOverlay =
    Boolean(conversation && currentUser) && isDetailOpen && !isXlViewport;

  const openDetails = () => {
    if (closeDetailTimerRef.current) {
      clearTimeout(closeDetailTimerRef.current);
      closeDetailTimerRef.current = null;
    }
    setIsClosingDetail(false);
    setIsDetailOpen(true);
  };

  const closeDetails = useCallback(() => {
    setIsDetailOpen((currentlyOpen) => {
      if (!currentlyOpen) return false;
      setIsClosingDetail(true);
      if (closeDetailTimerRef.current) {
        clearTimeout(closeDetailTimerRef.current);
      }
      closeDetailTimerRef.current = setTimeout(() => {
        setIsClosingDetail(false);
        closeDetailTimerRef.current = null;
      }, 200);
      return false;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (closeDetailTimerRef.current) {
        clearTimeout(closeDetailTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (shouldCloseDetailsOnResize(prevIsXlRef.current, isXlViewport)) {
      if (closeDetailTimerRef.current) {
        clearTimeout(closeDetailTimerRef.current);
        closeDetailTimerRef.current = null;
      }
      setIsClosingDetail(false);
      setIsDetailOpen(false);
    }
    prevIsXlRef.current = isXlViewport;
  }, [isXlViewport]);

  useEffect(() => {
    onDetailOverlayChange?.(isModalOverlay);
  }, [isModalOverlay, onDetailOverlayChange]);

  useEffect(() => {
    return () => {
      onDetailOverlayChange?.(false);
    };
  }, [onDetailOverlayChange]);

  useModalFocusTrap({
    active: isModalOverlay,
    containerRef: detailPanelRef,
    restoreFocusRef: detailTriggerRef,
    onClose: closeDetails,
  });

  useEffect(() => {
    if (!isDetailOpen || !isXlViewport) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const panel = detailPanelRef.current;
      if (e.key === "Escape" && !e.defaultPrevented) {
        if (panel && isInsideExternalDialog(e.target, panel)) return;
        closeDetails();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDetailOpen, isXlViewport, closeDetails]);

  // Reset per-thread reply/edit banners when switching threads
  const activeConversationId = conversation?._id ?? null;
  const prevConvForBannerRef = useRef<string | null>(activeConversationId);
  useEffect(() => {
    if (prevConvForBannerRef.current !== activeConversationId) {
      prevConvForBannerRef.current = activeConversationId;
      setReplyingTo(null);
      setEditingMessage(null);
    }
  }, [activeConversationId]);

  if (routeStatus === "loading" || (routeStatus === "ready" && !currentUser)) {
    return <EmptyChat mode="loading" onBack={onBack} />;
  }

  if (routeStatus === "not_found") {
    return <EmptyChat mode="not_found" onBack={onBack} />;
  }

  if (!conversation || !currentUser) {
    return (
      <EmptyChat
        mode={hasConversations ? "no_selection" : "no_conversations"}
        onStartDm={onStartDm}
        onCreateGroup={onCreateGroup}
      />
    );
  }

  return (
    <ActiveChatPane
      key={conversation._id}
      conversation={conversation}
      currentUser={currentUser}
      replyingTo={replyingTo}
      onReply={setReplyingTo}
      editingMessage={editingMessage}
      onEdit={setEditingMessage}
      isDetailOpen={isDetailOpen}
      isClosingDetail={isClosingDetail}
      onOpenDetails={openDetails}
      onCloseDetails={closeDetails}
      detailPanelId={detailPanelId}
      detailHeadingId={detailHeadingId}
      detailPanelRef={detailPanelRef}
      detailTriggerRef={detailTriggerRef}
      isModalOverlay={isModalOverlay}
      onBack={onBack}
      useH1Heading={useH1Heading}
    />
  );
}

type ActiveChatPaneProps = {
  conversation: PopulatedConversation;
  currentUser: PublicUser;
  replyingTo: PopulatedMessage | null;
  onReply: (message: PopulatedMessage | null) => void;
  editingMessage: PopulatedMessage | null;
  onEdit: (message: PopulatedMessage | null) => void;
  isDetailOpen: boolean;
  isClosingDetail: boolean;
  onOpenDetails: () => void;
  onCloseDetails: () => void;
  detailPanelId: string;
  detailHeadingId: string;
  detailPanelRef: React.RefObject<HTMLElement | null>;
  detailTriggerRef: React.RefObject<HTMLButtonElement | null>;
  isModalOverlay: boolean;
  onBack?: () => void;
  useH1Heading?: boolean;
};

function ActiveChatPane({
  conversation,
  currentUser,
  replyingTo,
  onReply,
  editingMessage,
  onEdit,
  isDetailOpen,
  isClosingDetail,
  onOpenDetails,
  onCloseDetails,
  detailPanelId,
  detailHeadingId,
  detailPanelRef,
  detailTriggerRef,
  isModalOverlay,
  onBack,
  useH1Heading = false,
}: ActiveChatPaneProps) {
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);

  const handleClearReply = useCallback(() => onReply(null), [onReply]);
  const handleClearEdit = useCallback(() => onEdit(null), [onEdit]);

  const composer = useChatComposer({
    conversation,
    currentUser,
    replyingTo,
    onClearReply: handleClearReply,
    editingMessage,
    onClearEdit: handleClearEdit,
  });

  const { focusTextarea } = composer;

  const handleMessageReply = useCallback(
    (msg: PopulatedMessage) => {
      onEdit(null);
      onReply(msg);
      focusTextarea();
    },
    [focusTextarea, onEdit, onReply]
  );

  const handleMessageEdit = useCallback(
    (msg: PopulatedMessage) => {
      onReply(null);
      onEdit(msg);
    },
    [onEdit, onReply]
  );

  const isDm = !conversation.isGroup;
  const otherUser = getOtherParticipant(
    conversation.participants,
    currentUser._id
  );
  const otherUserId = otherUser?._id;
  const canDropFiles = !composer.isComposerDisabled && !editingMessage;

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!canDropFiles || !isFileDragEvent(event.dataTransfer)) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!canDropFiles || !isFileDragEvent(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!canDropFiles || !isFileDragEvent(event.dataTransfer)) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    if (!canDropFiles || !isFileDragEvent(event.dataTransfer)) return;
    event.preventDefault();
    const dropped = Array.from(event.dataTransfer.files ?? []);
    if (dropped.length > 0) {
      composer.attachFiles(dropped);
    }
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex h-full min-h-0 min-w-0 flex-1 flex-row overflow-hidden bg-chat-canvas"
    >
      <div
        inert={isModalOverlay}
        aria-hidden={isModalOverlay || undefined}
        className="relative flex h-full min-w-0 flex-1 flex-col"
      >
        {isDraggingFiles && (
          <div
            data-slot="chat-drop-overlay"
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-3 z-(--z-popover) flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-primary bg-background/90 p-6 text-center backdrop-blur-xs"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary-text">
              <UploadCloud className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <p className="font-heading text-base font-bold text-foreground">
                Drop files to attach
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Photos, videos, audio, or documents (up to 10 files at a time)
              </p>
            </div>
          </div>
        )}

        <ChatHeader
          conversation={conversation}
          currentUser={currentUser}
          onBack={onBack}
          onOpenDetail={() =>
            isDetailOpen ? onCloseDetails() : onOpenDetails()
          }
          isDetailOpen={isDetailOpen}
          detailPanelId={detailPanelId}
          detailTriggerRef={detailTriggerRef}
          useH1Heading={useH1Heading}
        />

        <MessageList
          key={conversation._id}
          conversationId={conversation._id}
          currentUser={currentUser}
          isGroup={conversation.isGroup}
          isDm={isDm}
          otherUserId={otherUserId}
          onReply={handleMessageReply}
          onEdit={handleMessageEdit}
          participants={conversation.participants}
        />

        <ChatInput
          composer={composer}
          replyingTo={replyingTo}
          onClearReply={handleClearReply}
          editingMessage={editingMessage}
        />
      </div>

      {(isDetailOpen || isClosingDetail) && (
        <>
          <div
            role="presentation"
            aria-hidden="true"
            onClick={onCloseDetails}
            className={`fixed inset-0 z-(--z-drawer) bg-scrim backdrop-blur-[1px] transition-opacity duration-200 motion-reduce:transition-none xl:hidden ${
              isClosingDetail ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
          />
          <ConversationDetailPanel
            id={detailPanelId}
            headingId={detailHeadingId}
            panelRef={detailPanelRef}
            isModalOverlay={isModalOverlay}
            isClosing={isClosingDetail}
            onClose={onCloseDetails}
            conversation={conversation}
            currentUser={currentUser}
          />
        </>
      )}
    </div>
  );
}
