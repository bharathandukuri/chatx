import { useState, useMemo } from 'react';
import { ContextMenu as ContextMenuPrimitive } from 'radix-ui';
import { Reply, Edit, Trash2, Eye } from 'lucide-react';
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuPortal,
} from '@/components/ui/context-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { getAvatarUrl, getInitials, getUserDisplayName } from '@/lib/chat-utils';
import type { PopulatedMessage, MessageWithStatus, PublicUser } from '@/types/chat';
import useAuth from '@/context/auth.context';
import { cn } from '@/lib/utils';
import { QUICK_EMOJIS, EMOJI_CATEGORIES, EMOJI_NAMES } from '@/lib/emoji-constants';


type MessageContextMenuContentProps = {
  message: PopulatedMessage | MessageWithStatus;
  isOwn: boolean;
  isDm: boolean;
  status: string;
  participants?: (PublicUser | null)[];
  onReply?: (msg: PopulatedMessage) => void;
  onReact: (emoji: string) => void;
  onEdit?: () => void;
  onDelete: () => void;
  onCopy: () => void;
};

export function MessageContextMenuContent({
  message, isOwn, isDm, status, participants, onReply, onReact, onEdit, onDelete, onCopy,
}: MessageContextMenuContentProps) {
  const { accessTokenPayload } = useAuth();
  const currentUserId = accessTokenPayload?.sub;

  const [selectedCategory, setSelectedCategory] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [isViewsOpen, setIsViewsOpen] = useState(false);

  const seenEntries = useMemo(() => {
    if (!message.readBy) return [];
    const seen = new Set<string>();
    const entries: Array<{ key: string; user: PublicUser | null }> = [];
    const participantList = participants ?? [];

    message.readBy.forEach((uid, idx) => {
      if (uid == null) {
        entries.push({ key: `deleted-${idx}`, user: null });
        return;
      }

      const rawObj =
        typeof uid === 'object' && '_id' in uid ? (uid as PublicUser) : null;
      const uidStr = rawObj ? String(rawObj._id) : String(uid);
      if (!uidStr || seen.has(uidStr)) return;
      seen.add(uidStr);

      const matchedParticipant =
        participantList.find(
          (p): p is PublicUser => Boolean(p) && String(p!._id) === uidStr
        ) ?? (rawObj && 'name' in rawObj ? rawObj : null);

      entries.push({ key: uidStr, user: matchedParticipant });
    });

    return entries;
  }, [message.readBy, participants]);

  // Check if current user has already selected a specific reaction
  const isEmojiUsed = (emoji: string) => {
    if (!currentUserId || !message.reactions) return false;
    return message.reactions.some((r) => {
      const reactionUserId = typeof r.userId === 'object' && r.userId !== null
        ? r.userId._id
        : String(r.userId);
      return reactionUserId === currentUserId && r.emoji === emoji;
    });
  };

  // Filter emojis based on query
  const filteredEmojis = useMemo(() => {
    if (!searchQuery) return [];
    const query = searchQuery.toLowerCase().trim();
    const results: string[] = [];

    for (const cat of EMOJI_CATEGORIES) {
      for (const emoji of cat.emojis) {
        const desc = EMOJI_NAMES[emoji]?.toLowerCase() || '';
        if (emoji === query || desc.includes(query)) {
          results.push(emoji);
        }
      }
    }
    return Array.from(new Set(results));
  }, [searchQuery]);

  return (
    <ContextMenuContent className="w-60">
      {status !== 'sending' && !message.isDeleted && (
        <>
          {/* Quick Reactions Bar */}
          <div className="flex items-center justify-between px-2.5 py-1.5 gap-1 select-none">
            {QUICK_EMOJIS.map((emoji) => {
              const isUsed = isEmojiUsed(emoji);
              return (
                <button
                  key={emoji}
                  onClick={() => onReact(emoji)}
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-base transition-all hover:scale-120 active:scale-95",
                    isUsed ? "bg-primary/25 ring-2 ring-primary/40 font-semibold" : "hover:bg-accent"
                  )}
                >
                  {emoji}
                </button>
              );
            })}

            {/* Plus Button triggering the Searchable categorized Emoji Picker Sub-menu */}
            <ContextMenuSub>
              <ContextMenuPrimitive.SubTrigger asChild>
                <button
                  className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold text-muted-foreground hover:bg-accent hover:scale-120 active:scale-95 cursor-pointer transition-all outline-hidden"
                >
                  +
                </button>
              </ContextMenuPrimitive.SubTrigger>
              <ContextMenuPortal>
                <ContextMenuSubContent className="w-72 p-2 focus:outline-hidden">
                  <div className="flex flex-col gap-2">
                    {/* Search input */}
                    <input
                      type="text"
                      placeholder="Search emojis..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs outline-hidden focus:ring-1 focus:ring-primary"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                      }}
                    />

                    {/* Category Tabs (only shown when search query is empty) */}
                    {!searchQuery && (
                      <div className="flex justify-between border-b border-border/40 pb-1.5 mb-0.5">
                        {EMOJI_CATEGORIES.map((cat, idx) => (
                          <button
                            key={cat.name}
                            title={cat.name}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setSelectedCategory(idx);
                            }}
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded-md text-sm transition-all",
                              selectedCategory === idx ? "bg-accent text-accent-foreground font-semibold scale-105" : "opacity-60 hover:opacity-100 hover:bg-accent/40"
                            )}
                          >
                            {cat.icon}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Emoji Grid Area */}
                    <div className="max-h-48 overflow-y-auto pr-1">
                      {searchQuery ? (
                        filteredEmojis.length > 0 ? (
                          <div className="grid grid-cols-6 gap-1">
                            {filteredEmojis.map((emoji) => {
                              const isUsed = isEmojiUsed(emoji);
                              return (
                                <button
                                  key={emoji}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onReact(emoji);
                                  }}
                                  className={cn(
                                    "flex h-8 w-8 items-center justify-center rounded-md text-lg transition-all",
                                    isUsed ? "bg-primary/25 ring-2 ring-primary/40 font-semibold" : "hover:bg-accent hover:scale-115 active:scale-95"
                                  )}
                                >
                                  {emoji}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] text-muted-foreground text-center py-4">No matching emojis found</p>
                        )
                      ) : (
                        <div className="grid grid-cols-6 gap-1">
                          {EMOJI_CATEGORIES[selectedCategory].emojis.map((emoji) => {
                            const isUsed = isEmojiUsed(emoji);
                            return (
                              <button
                                key={emoji}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onReact(emoji);
                                }}
                                className={cn(
                                  "flex h-8 w-8 items-center justify-center rounded-md text-lg transition-all",
                                  isUsed ? "bg-primary/25 ring-2 ring-primary/40 font-semibold" : "hover:bg-accent hover:scale-115 active:scale-95"
                                )}
                              >
                                {emoji}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </ContextMenuSubContent>
              </ContextMenuPortal>
            </ContextMenuSub>
          </div>
          <ContextMenuSeparator />
        </>
      )}

      {onReply && status !== 'sending' && !message.isDeleted && (
        <ContextMenuItem onClick={() => onReply(message as PopulatedMessage)}>
          <Reply className="h-4 w-4 mr-2" />
          Reply
        </ContextMenuItem>
      )}

      {!isDm && status === 'sent' && !message.isDeleted && (
        <ContextMenuItem
          onSelect={(e) => {
            e.preventDefault();
            setIsViewsOpen(true);
          }}
        >
          <Eye className="h-4 w-4 mr-2" />
          Seen by...
        </ContextMenuItem>
      )}

      {message.text && !message.isDeleted && (
        <ContextMenuItem onClick={onCopy}>Copy text</ContextMenuItem>
      )}

      {isOwn && !message.isDeleted && (status === 'sent' || status === 'error') && (
        <>
          <ContextMenuSeparator />
          {status === 'sent' && message.text && onEdit && (
            <ContextMenuItem onClick={onEdit}>
              <Edit className="h-4 w-4 mr-2" />
              Edit message
            </ContextMenuItem>
          )}
          <ContextMenuItem variant="destructive" onClick={onDelete}>
            <Trash2 className="h-4 w-4 mr-2" />
            Delete message
          </ContextMenuItem>
        </>
      )}

      {/* Seen By Dialog */}
      <Dialog open={isViewsOpen} onOpenChange={setIsViewsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-primary" />
              Message Views
            </DialogTitle>
            <DialogDescription>
              See who has read this message.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-60 overflow-y-auto space-y-3 py-2">
            {seenEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No views yet</p>
            ) : (
              seenEntries.map(({ key, user }) => {
                const displayName = getUserDisplayName(user);
                return (
                  <div key={key} className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={getAvatarUrl(user?.avatar)} />
                      <AvatarFallback className="text-xs bg-primary/10 text-primary">
                        {getInitials(user?.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{displayName}</p>
                      {user?.username && (
                        <p className="text-xs text-muted-foreground truncate">@{user.username}</p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </ContextMenuContent>
  );
}
