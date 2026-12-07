import { lazy, Suspense, useEffect, useRef } from "react";
import { Ban, Check, Send, Smile } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { useChatComposer } from "@/hooks/use-chat-composer";
import { cn } from "@/lib/utils";
import type { PopulatedMessage } from "@/types/chat";
import { AttachmentMenu } from "./components/attachment-menu";
import { ReplyEditBanner } from "./components/reply-edit-banner";
import { PendingAttachments } from "./pending-attachments";

const LazyEmojiPickerPanel = lazy(
  () => import("@/pages/dashboard/components/emoji-picker-panel")
);

type ChatInputProps = {
  composer: ReturnType<typeof useChatComposer>;
  replyingTo: PopulatedMessage | null;
  onClearReply: () => void;
  editingMessage: PopulatedMessage | null;
};

export function ChatInput({
  composer,
  replyingTo,
  onClearReply,
  editingMessage,
}: ChatInputProps) {
  const {
    draft,
    textareaRef,
    fileInputRef,
    pendingAttachments,
    uploadingItems,
    showAttachMenu,
    setShowAttachMenu,
    isEmojiOpen,
    setIsEmojiOpen,
    isMobileViewport,
    canSend,
    isComposerDisabled,
    disabledReason,
    canUnblockInline,
    isUnblocking,
    handleUnblockPeer,
    emitTypingStop,
    syncSelection,
    handleDraftChange,
    insertEmoji,
    focusTextarea,
    handleCancelEdit,
    handleSend,
    handleCompositionStart,
    handleCompositionEnd,
    handleKeyDown,
    handleAttachmentSelect,
    onFilesSelected,
    handlePaste,
    removeAttachment,
    cancelUpload,
  } = composer;

  const emojiPopoverRef = useRef<HTMLDivElement | null>(null);
  const emojiButtonRef = useRef<HTMLButtonElement | null>(null);

  // Close desktop emoji popover on Esc or outside click and restore textarea focus on Esc
  useEffect(() => {
    if (!isEmojiOpen || isMobileViewport) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        emojiPopoverRef.current?.contains(target) ||
        emojiButtonRef.current?.contains(target)
      ) {
        return;
      }
      setIsEmojiOpen(false);
    };

    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setIsEmojiOpen(false);
        focusTextarea();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleWindowKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleWindowKeyDown, true);
    };
  }, [focusTextarea, isEmojiOpen, isMobileViewport, setIsEmojiOpen]);

  return (
    <footer className="shrink-0 border-t border-border bg-sidebar/90 p-3 backdrop-blur-sm md:p-4">
      <div className="mx-auto max-w-[820px] space-y-2.5">
        {isComposerDisabled ? (
          <div
            data-slot="composer-disabled-banner"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/70 px-3.5 py-2.5 text-sm text-muted-foreground"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Ban className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <p className="text-xs font-medium text-foreground sm:text-sm">
                {disabledReason}
              </p>
            </div>
            {canUnblockInline && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUnblocking}
                onClick={() => void handleUnblockPeer()}
                className="min-h-9 shrink-0 rounded-lg border-border text-xs font-semibold"
              >
                {isUnblocking ? "Unblocking..." : "Unblock"}
              </Button>
            )}
          </div>
        ) : (
          <>
            <ReplyEditBanner
              editingMessage={editingMessage}
              replyingTo={replyingTo}
              onCancelEdit={handleCancelEdit}
              onClearReply={onClearReply}
            />

            {!editingMessage && (
              <PendingAttachments
                items={pendingAttachments}
                uploadingItems={uploadingItems}
                onRemove={removeAttachment}
                onCancelUpload={cancelUpload}
              />
            )}
          </>
        )}

        <div className="relative flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={onFilesSelected}
            disabled={isComposerDisabled || Boolean(editingMessage)}
          />

          <AttachmentMenu
            isOpen={showAttachMenu}
            disabled={isComposerDisabled || Boolean(editingMessage)}
            onToggle={() => {
              setIsEmojiOpen(false);
              setShowAttachMenu((prev) => !prev);
            }}
            onClose={() => setShowAttachMenu(false)}
            onSelect={handleAttachmentSelect}
          />

          <Textarea
            ref={textareaRef}
            value={draft}
            disabled={isComposerDisabled}
            aria-label="Message input"
            onChange={(e) => handleDraftChange(e.target.value)}
            onCompositionStart={handleCompositionStart}
            onCompositionEnd={handleCompositionEnd}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onSelect={syncSelection}
            onClick={syncSelection}
            onKeyUp={syncSelection}
            onBlur={emitTypingStop}
            placeholder={
              isComposerDisabled
                ? "Messaging disabled"
                : editingMessage
                  ? "Edit your message..."
                  : "Write a message..."
            }
            rows={1}
            className="[field-sizing:normal] max-h-40 min-h-11 flex-1 resize-none overflow-y-auto rounded-2xl border-input-border bg-background py-2.5 text-base leading-6 md:text-sm md:leading-5"
          />

          <div className="relative shrink-0">
            <Button
              ref={emojiButtonRef}
              type="button"
              variant={isEmojiOpen ? "secondary" : "outline"}
              size="icon"
              aria-label="Add emoji"
              aria-expanded={isEmojiOpen}
              disabled={isComposerDisabled}
              onClick={() => {
                setShowAttachMenu(false);
                setIsEmojiOpen((prev) => !prev);
              }}
              className="h-11 w-11 shrink-0 rounded-full border-border bg-background text-foreground hover:bg-row-hover"
            >
              <Smile className="h-4.5 w-4.5" aria-hidden="true" />
            </Button>

            {isEmojiOpen && !isMobileViewport && (
              <div
                ref={emojiPopoverRef}
                data-slot="composer-emoji-popover"
                role="dialog"
                aria-label="Emoji picker"
                className="absolute right-0 bottom-14 z-(--z-popover) w-[320px] rounded-2xl border border-border bg-popover p-2 text-popover-foreground shadow-xl"
              >
                <Suspense
                  fallback={
                    <div className="flex h-[320px] items-center justify-center text-xs text-muted-foreground">
                      Loading emojis...
                    </div>
                  }
                >
                  <LazyEmojiPickerPanel
                    closeOnSelect={false}
                    onSelect={insertEmoji}
                    onClose={() => {
                      setIsEmojiOpen(false);
                      focusTextarea();
                    }}
                  />
                </Suspense>
              </div>
            )}
          </div>

          <Button
            type="button"
            size="icon"
            aria-label={editingMessage ? "Save edited message" : "Send message"}
            onClick={() => void handleSend()}
            disabled={!canSend}
            className={cn(
              "h-11 w-11 shrink-0 rounded-full shadow-xs disabled:border disabled:border-primary-disabled-border disabled:bg-primary-disabled disabled:text-primary-disabled-foreground disabled:opacity-100 disabled:shadow-none",
              !canSend && "cursor-not-allowed"
            )}
          >
            {editingMessage ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>

        {isMobileViewport && (
          <Sheet
            open={isEmojiOpen}
            onOpenChange={(open) => {
              setIsEmojiOpen(open);
              if (!open) focusTextarea();
            }}
          >
            <SheetContent
              side="bottom"
              className="rounded-t-2xl border-border bg-popover px-3 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]"
            >
              <SheetHeader className="pb-2 text-left">
                <SheetTitle className="text-sm font-semibold">
                  Insert emoji
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Choose emojis to insert at the cursor position
                </SheetDescription>
              </SheetHeader>
              {isEmojiOpen && (
                <Suspense
                  fallback={
                    <div className="flex h-[260px] items-center justify-center text-xs text-muted-foreground">
                      Loading emojis...
                    </div>
                  }
                >
                  <LazyEmojiPickerPanel
                    closeOnSelect={false}
                    onSelect={insertEmoji}
                    onClose={() => {
                      setIsEmojiOpen(false);
                      focusTextarea();
                    }}
                  />
                </Suspense>
              )}
            </SheetContent>
          </Sheet>
        )}
      </div>
    </footer>
  );
}
