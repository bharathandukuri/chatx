import type { RefObject } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/UserAvatar';
import { usePresenceStore } from '@/store/presence';
import { cn } from '@/lib/utils';
import {
  formatLastSeen,
  getConversationTitle,
  getOtherParticipant,
} from '@/lib/chat-utils';
import type { PopulatedConversation, PublicUser } from '@/types/chat';

type ChatHeaderProps = {
  conversation: PopulatedConversation;
  currentUser: PublicUser;
  onBack?: () => void;
  onOpenDetail: () => void;
  isDetailOpen?: boolean;
  detailPanelId?: string;
  detailTriggerRef?: RefObject<HTMLButtonElement | null>;
};

export function ChatHeader({
  conversation,
  currentUser,
  onBack,
  onOpenDetail,
  isDetailOpen = false,
  detailPanelId,
  detailTriggerRef,
}: ChatHeaderProps) {
  const conversationId = conversation._id;
  const currentUserId = currentUser._id;
  const isDm = !conversation.isGroup;

  const otherUser = getOtherParticipant(conversation.participants, currentUserId);
  const otherUserId = otherUser?._id;

  const isOnline = usePresenceStore((s) =>
    s.onlineUserIds.has(otherUserId ?? '')
  );

  const isOtherTyping = usePresenceStore((s) => {
    const r = s.typingByConversation[conversationId];
    return r ? Object.keys(r).some((uid) => uid !== currentUserId && r[uid]) : false;
  });

  const otherLastSeen = usePresenceStore((s) =>
    otherUserId ? s.lastSeenByUser[otherUserId] : undefined
  );

  const title = getConversationTitle(conversation, currentUserId);

  const activeParticipantCount = (conversation.participants ?? []).filter(Boolean).length;
  let statusLine = isDm ? 'Deleted user' : `${activeParticipantCount} members`;
  if (isDm && otherUserId) {
    if (isOtherTyping) {
      statusLine = 'typing...';
    } else if (isOnline) {
      statusLine = 'Online';
    } else {
      statusLine = formatLastSeen(otherLastSeen || otherUser?.lastSeenAt);
    }
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border/50 bg-card/30 px-4 backdrop-blur-sm">
      {onBack && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="md:hidden"
          aria-label="Back to chats"
          onClick={onBack}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
      )}
      <button
        ref={detailTriggerRef}
        type="button"
        onClick={onOpenDetail}
        aria-expanded={isDetailOpen}
        aria-controls={detailPanelId}
        aria-label={`View ${conversation.isGroup ? 'group' : 'contact'} info for ${title}`}
        className="flex flex-1 min-w-0 items-center gap-3 rounded-lg px-1 py-1 text-left cursor-pointer hover:opacity-80 transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <UserAvatar
          user={isDm ? otherUser : undefined}
          avatar={conversation.isGroup ? conversation.groupAvatar : undefined}
          name={conversation.isGroup ? title : undefined}
          isOnline={isDm && Boolean(otherUserId) && isOnline}
          size="lg"
          className="ring-2 ring-primary/15"
          fallbackClassName="bg-primary/10 text-xs font-bold text-primary"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p
            className={cn(
              'truncate text-xs',
              isOtherTyping
                ? 'font-medium text-primary'
                : 'text-muted-foreground'
            )}
          >
            {statusLine}
          </p>
        </div>
      </button>
    </header>
  );
}
