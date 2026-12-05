import { memo, useEffect, useMemo } from "react";
import { UserAvatar } from "@/components/UserAvatar";
import { getSenderColorVar, getUserDisplayName } from "@/lib/chat-utils";
import { usePresenceStore } from "@/store/presence";
import type { PublicUser } from "@/types/chat";

type TypingIndicatorProps = {
  conversationId: string;
  currentUserId: string;
  isGroup: boolean;
  participants: (PublicUser | null)[];
  onTypingStartVisible?: () => void;
};

const EMPTY_TYPING_USERS: PublicUser[] = [];

/**
 * Isolates `usePresenceStore` typing subscriptions so typing events update
 * only this footer without re-rendering MessageList or memoized bubbles.
 */
function TypingIndicatorComponent({
  conversationId,
  currentUserId,
  isGroup,
  participants,
  onTypingStartVisible,
}: TypingIndicatorProps) {
  const typingRecord = usePresenceStore(
    (state) => state.typingByConversation[conversationId]
  );

  const typingUsers = useMemo(() => {
    if (!typingRecord) return EMPTY_TYPING_USERS;
    const activeIds = Object.keys(typingRecord).filter(
      (uid) => uid !== currentUserId && typingRecord[uid]
    );
    if (activeIds.length === 0) return EMPTY_TYPING_USERS;

    return activeIds
      .map((uid) =>
        participants.find((p): p is PublicUser => Boolean(p) && p!._id === uid)
      )
      .filter((u): u is PublicUser => Boolean(u));
  }, [typingRecord, currentUserId, participants]);

  useEffect(() => {
    if (typingUsers.length > 0) {
      onTypingStartVisible?.();
    }
  }, [typingUsers.length, onTypingStartVisible]);

  if (typingUsers.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={
        typingUsers.length === 1
          ? `${getUserDisplayName(typingUsers[0])} is typing`
          : "Multiple participants are typing"
      }
      className="mt-2.5 flex flex-col gap-2"
    >
      {typingUsers.map((user) => {
        const displayName = getUserDisplayName(user);
        const senderHue = getSenderColorVar(user._id, displayName);
        return (
          <div
            key={`typing-${user._id}`}
            className="flex max-w-[70%] items-end gap-2 self-start"
          >
            <div className="w-8 shrink-0">
              <UserAvatar user={user} size="sm" className="mb-0.5" />
            </div>
            <div className="flex flex-col">
              {isGroup && (
                <span
                  className="mb-1 px-1 text-xs font-semibold"
                  style={{ color: senderHue }}
                >
                  {displayName}
                </span>
              )}
              <div className="rounded-2xl rounded-bl-sm border border-[var(--bubble-received-border)] bg-[var(--bubble-received)] px-4 py-3 text-[var(--bubble-received-foreground)] shadow-2xs">
                <div className="flex items-center gap-1.5 py-0.5">
                  <span
                    className="h-2 w-2 animate-bounce rounded-full bg-[var(--bubble-received-muted)] motion-reduce:animate-none"
                    style={{ animationDelay: "-0.3s" }}
                  />
                  <span
                    className="h-2 w-2 animate-bounce rounded-full bg-[var(--bubble-received-muted)] motion-reduce:animate-none"
                    style={{ animationDelay: "-0.15s" }}
                  />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--bubble-received-muted)] motion-reduce:animate-none" />
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export const TypingIndicator = memo(TypingIndicatorComponent);
TypingIndicator.displayName = "TypingIndicator";
