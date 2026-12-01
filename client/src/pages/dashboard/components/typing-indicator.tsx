import { UserAvatar } from '@/components/UserAvatar';
import type { PublicUser } from '@/types/chat';
import { getUserDisplayName } from '@/lib/chat-utils';

type TypingIndicatorProps = {
  typingUsers: PublicUser[];
  isGroup: boolean;
};

export function TypingIndicator({ typingUsers, isGroup }: TypingIndicatorProps) {
  if (typingUsers.length === 0) return null;
  return (
    <>
      {typingUsers.map((user) => {
        const displayName = getUserDisplayName(user);
        return (
        <div
          key={`typing-${user._id}`}
          className="flex items-end gap-2 self-start max-w-[70%] animate-in fade-in-0 slide-in-from-bottom-2 duration-200"
        >
          {isGroup && (
            <UserAvatar
              user={user}
              size="sm"
              className="mb-1 ring-1 ring-primary/10"
              fallbackClassName="bg-primary/10 text-[10px] font-bold text-primary"
            />
          )}
          <div className="flex flex-col">
            {isGroup && (
              <span className="text-[11px] font-medium text-primary/80 px-1 mb-0.5">{displayName}</span>
            )}
            <div className="rounded-2xl rounded-tl-none bg-card/65 px-4 py-3 text-card-foreground shadow-xs border border-border/40">
              <div className="flex items-center gap-1.5 py-1 px-0.5">
                <span className="h-2 w-2 animate-bounce rounded-full bg-foreground/60" style={{ animationDelay: '-0.3s' }} />
                <span className="h-2 w-2 animate-bounce rounded-full bg-foreground/60" style={{ animationDelay: '-0.15s' }} />
                <span className="h-2 w-2 animate-bounce rounded-full bg-foreground/60" />
              </div>
            </div>
          </div>
        </div>
        );
      })}
    </>
  );
}
