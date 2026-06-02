import { cn } from '@/lib/utils';

type ReactionCount = { emoji: string; count: number; users: string[] };

type ReactionBadgesProps = {
  reactions: ReactionCount[];
  isOwn: boolean;
  onReact: (emoji: string) => void;
};

export function ReactionBadges({ reactions, isOwn, onReact }: ReactionBadgesProps) {
  if (reactions.length === 0) return null;
  return (
    <div className={cn('flex flex-wrap gap-1 mt-0.5 animate-in zoom-in-95 duration-100', isOwn ? 'justify-end' : 'justify-start')}>
      {reactions.map(({ emoji, count, users }) => (
        <button
          key={emoji}
          title={users.join(', ')}
          onClick={() => onReact(emoji)}
          className="flex items-center gap-1 rounded-full border border-border/50 bg-card/90 dark:bg-muted/90 px-1.5 py-0.5 text-xs shadow-xs hover:scale-105 active:scale-95 transition-all select-none"
        >
          <span>{emoji}</span>
          {count > 1 && <span className="text-[9px] font-bold text-muted-foreground">{count}</span>}
        </button>
      ))}
    </div>
  );
}
