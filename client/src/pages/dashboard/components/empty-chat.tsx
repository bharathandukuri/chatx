import {
  ArrowLeft,
  MessageSquare,
  MessageSquarePlus,
  SearchX,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export type EmptyChatMode =
  | "no_selection"
  | "no_conversations"
  | "loading"
  | "not_found";

type EmptyChatProps = {
  mode?: EmptyChatMode;
  onStartDm?: () => void;
  onCreateGroup?: () => void;
  onBack?: () => void;
};

export function EmptyChat({
  mode = "no_selection",
  onStartDm,
  onCreateGroup,
  onBack,
}: EmptyChatProps) {
  if (mode === "loading") {
    return (
      <div className="flex flex-1 flex-col bg-chat-canvas">
        {onBack && (
          <header className="flex h-14 shrink-0 items-center border-b border-border bg-sidebar px-3 md:hidden">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Back to chats"
              onClick={onBack}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </header>
        )}
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <Spinner className="h-8 w-8 text-primary" />
          <p className="text-sm text-muted-foreground">Loading conversation…</p>
        </div>
      </div>
    );
  }

  if (mode === "not_found") {
    return (
      <div className="flex flex-1 flex-col bg-chat-canvas">
        {onBack && (
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-sidebar px-3 md:hidden">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Back to chats"
              onClick={onBack}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <span className="font-heading text-sm font-semibold">
              Conversation
            </span>
          </header>
        )}
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-border bg-card text-muted-foreground shadow-xs">
            <SearchX className="h-9 w-9" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-heading text-xl font-bold tracking-tight text-foreground">
              Conversation unavailable
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              This conversation does not exist, was deleted, or is not
              accessible to your account.
            </p>
          </div>
          {onBack && (
            <Button type="button" onClick={onBack} className="mt-1 gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to chats
            </Button>
          )}
        </div>
      </div>
    );
  }

  const isFirstRun = mode === "no_conversations";

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-chat-canvas p-8 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] text-[var(--bubble-quote-accent)] shadow-xs">
        <MessageSquare className="h-9 w-9" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-heading text-xl font-bold tracking-tight text-foreground">
          {isFirstRun ? "No conversations yet" : "Your messages"}
        </h2>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          {isFirstRun
            ? "Start a direct chat or create a group to begin messaging."
            : "Select a conversation on the left or start a new chat to begin messaging."}
        </p>
      </div>

      {(onStartDm || onCreateGroup) && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
          {onStartDm && (
            <Button
              type="button"
              variant={isFirstRun ? "default" : "outline"}
              size="sm"
              onClick={onStartDm}
              className="gap-1.5"
            >
              <MessageSquarePlus className="h-4 w-4" />
              Start a chat
            </Button>
          )}
          {onCreateGroup && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCreateGroup}
              className="gap-1.5"
            >
              <Users className="h-4 w-4" />
              Create a group
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
