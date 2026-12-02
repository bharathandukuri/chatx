import { MessageSquare } from "lucide-react";

export function EmptyChat() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-chat-canvas p-8 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] text-[var(--bubble-quote-accent)] shadow-xs">
        <MessageSquare className="h-9 w-9" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-heading text-xl font-bold tracking-tight text-foreground">
          Your messages
        </h2>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          Select a conversation on the left or start a new chat to begin messaging.
        </p>
      </div>
    </div>
  );
}
