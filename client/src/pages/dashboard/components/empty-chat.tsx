import { Send } from 'lucide-react';

export function EmptyChat() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-linear-to-b from-muted/30 to-background p-8 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10 ring-1 ring-primary/20">
        <Send className="h-9 w-9 text-primary" />
      </div>
      <div>
        <p className="text-lg font-semibold">Your messages</p>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          Select a conversation or start a new DM.
        </p>
      </div>
    </div>
  );
}
