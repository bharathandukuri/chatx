import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePresenceStore } from '@/store/presence';
import { cn } from '@/lib/utils';
import {
  formatLastSeen,
  getAvatarUrl,
  getConversationTitle,
  getInitials,
  getOtherParticipant,
} from '@/lib/chat-utils';
import type { PopulatedConversation, PublicUser } from '@/types/chat';

type ChatHeaderProps = {
  conversation: PopulatedConversation;
  currentUser: PublicUser;
  onBack?: () => void;
  onOpenDetail: () => void;
};

export function ChatHeader({ conversation, currentUser, onBack, onOpenDetail }: ChatHeaderProps) {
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
  const headerAvatar = conversation.isGroup
    ? getAvatarUrl(conversation.groupAvatar)
    : getAvatarUrl(otherUser?.avatar);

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
          onClick={onBack}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
      )}
      <div
        onClick={onOpenDetail}
        className="flex flex-1 min-w-0 items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
      >
        <div className="relative">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-primary/10 ring-2 ring-primary/15">
            {headerAvatar ? (
              <img
                src={headerAvatar}
                alt={title}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-primary">
                {getInitials(title)}
              </span>
            )}
          </div>
          {isDm && otherUserId && isOnline && (
            <span className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />
          )}
        </div>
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
      </div>
    </header>
  );
}
