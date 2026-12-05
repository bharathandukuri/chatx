import { useEffect, useRef, useState } from "react";
import { useIsXlViewport } from "@/hooks/use-media-query";
import { shouldCloseDetailsOnResize } from "@/lib/layout-utils";
import { EmptyChat } from "@/pages/dashboard/components/empty-chat";
import { getOtherParticipant } from "@/lib/chat-utils";
import { ChatHeader } from "@/pages/dashboard/components/chat-header";
import { MessageList } from "@/pages/dashboard/components/message-list";
import { ChatInput } from "./chat-input";
import { ConversationDetailPanel } from "@/pages/dashboard/conversation-detail-panel";
import type {
  PopulatedConversation,
  PopulatedMessage,
  PublicUser,
} from "@/types/chat";

type ChatWindowProps = {
  conversation: PopulatedConversation | null;
  currentUser: PublicUser | null;
  routeStatus?: "idle" | "loading" | "ready" | "not_found";
  hasConversations?: boolean;
  onBack?: () => void;
  onStartDm?: () => void;
  onCreateGroup?: () => void;
};

export function ChatWindow({
  conversation,
  currentUser,
  routeStatus = "idle",
  hasConversations = true,
  onBack,
  onStartDm,
  onCreateGroup,
}: ChatWindowProps) {
  const [replyingTo, setReplyingTo] = useState<PopulatedMessage | null>(null);
  const [editingMessage, setEditingMessage] =
    useState<PopulatedMessage | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const isXlViewport = useIsXlViewport();
  const prevIsXlRef = useRef(isXlViewport);

  useEffect(() => {
    if (shouldCloseDetailsOnResize(prevIsXlRef.current, isXlViewport)) {
      setIsDetailOpen(false);
    }
    prevIsXlRef.current = isXlViewport;
  }, [isXlViewport]);

  useEffect(() => {
    if (!isDetailOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDetailOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDetailOpen]);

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

  const isDm = !conversation.isGroup;
  const otherUser = getOtherParticipant(
    conversation.participants,
    currentUser._id
  );
  const otherUserId = otherUser?._id;

  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-row overflow-hidden bg-chat-canvas">
      <div className="flex h-full min-w-0 flex-1 flex-col">
        <ChatHeader
          conversation={conversation}
          currentUser={currentUser}
          onBack={onBack}
          onOpenDetail={() => setIsDetailOpen((prev) => !prev)}
        />

        <MessageList
          key={conversation._id}
          conversationId={conversation._id}
          currentUser={currentUser}
          isGroup={conversation.isGroup}
          isDm={isDm}
          otherUserId={otherUserId}
          onReply={setReplyingTo}
          onEdit={setEditingMessage}
          participants={conversation.participants}
        />

        <ChatInput
          conversationId={conversation._id}
          currentUser={currentUser}
          replyingTo={replyingTo}
          onClearReply={() => setReplyingTo(null)}
          editingMessage={editingMessage}
          onClearEdit={() => setEditingMessage(null)}
        />
      </div>

      {isDetailOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setIsDetailOpen(false)}
            className="absolute inset-0 z-(--z-drawer) bg-scrim backdrop-blur-[1px] xl:hidden"
          />
          <ConversationDetailPanel
            onClose={() => setIsDetailOpen(false)}
            conversation={conversation}
            currentUser={currentUser}
          />
        </>
      )}
    </div>
  );
}
