import { useState } from "react";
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
  onBack?: () => void;
};

export function ChatWindow({
  conversation,
  currentUser,
  onBack,
}: ChatWindowProps) {
  const [replyingTo, setReplyingTo] = useState<PopulatedMessage | null>(null);
  const [editingMessage, setEditingMessage] =
    useState<PopulatedMessage | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  if (!conversation || !currentUser) {
    return <EmptyChat />;
  }

  const isDm = !conversation.isGroup;
  const otherUser = getOtherParticipant(
    conversation.participants,
    currentUser._id
  );
  const otherUserId = otherUser?._id;

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-row overflow-hidden bg-background">
      <div className="flex h-full min-w-0 flex-1 flex-col">
        <ChatHeader
          conversation={conversation}
          currentUser={currentUser}
          onBack={onBack}
          onOpenDetail={() => setIsDetailOpen(true)}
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
        <ConversationDetailPanel
          onClose={() => setIsDetailOpen(false)}
          conversation={conversation}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}
