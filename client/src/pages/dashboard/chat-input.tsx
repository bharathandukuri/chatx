import { Check, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useChatComposer } from "@/hooks/use-chat-composer";
import { cn } from "@/lib/utils";
import type { PopulatedMessage, PublicUser } from "@/types/chat";
import { AttachmentMenu } from "./components/attachment-menu";
import { ReplyEditBanner } from "./components/reply-edit-banner";
import { PendingAttachments } from "./pending-attachments";

type ChatInputProps = {
  conversationId: string;
  currentUser: PublicUser;
  replyingTo: PopulatedMessage | null;
  onClearReply: () => void;
  editingMessage: PopulatedMessage | null;
  onClearEdit: () => void;
};

export function ChatInput({
  conversationId,
  currentUser,
  replyingTo,
  onClearReply,
  editingMessage,
  onClearEdit,
}: ChatInputProps) {
  const {
    draft,
    pendingAttachments,
    showAttachMenu,
    setShowAttachMenu,
    fileInputRef,
    canSend,
    emitTypingStop,
    handleDraftChange,
    handleCancelEdit,
    handleSend,
    handleKeyDown,
    handleAttachmentSelect,
    onFilesSelected,
    removeAttachment,
  } = useChatComposer({
    conversationId,
    currentUser,
    replyingTo,
    onClearReply,
    editingMessage,
    onClearEdit,
  });

  return (
    <footer className="shrink-0 border-t border-border bg-sidebar/90 p-3 backdrop-blur-sm md:p-4">
      <div className="mx-auto max-w-[820px] space-y-3">
        <ReplyEditBanner
          editingMessage={editingMessage}
          replyingTo={replyingTo}
          onCancelEdit={handleCancelEdit}
          onClearReply={onClearReply}
        />

        {!editingMessage && (
          <PendingAttachments
            items={pendingAttachments}
            onRemove={removeAttachment}
          />
        )}

        <div className="relative flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={onFilesSelected}
          />

          <AttachmentMenu
            isOpen={showAttachMenu}
            disabled={!!editingMessage}
            onToggle={() => setShowAttachMenu((prev) => !prev)}
            onClose={() => setShowAttachMenu(false)}
            onSelect={handleAttachmentSelect}
          />

          <Textarea
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={emitTypingStop}
            placeholder={
              editingMessage ? "Edit your message..." : "Write a message..."
            }
            rows={1}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border-border/60 bg-background py-3"
          />

          <Button
            size="icon"
            onClick={() => void handleSend()}
            disabled={!canSend}
            className={cn(
              "h-11 w-11 shrink-0 rounded-full shadow-md",
              editingMessage
                ? "bg-amber-500 shadow-amber-500/25 hover:bg-amber-600"
                : "shadow-primary/25"
            )}
          >
            {editingMessage ? (
              <Check className="h-4 w-4" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </footer>
  );
}
