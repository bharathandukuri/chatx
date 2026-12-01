import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Paperclip,
  Send,
  X,
  FileText,
  Image as ImageIcon,
  Music,
  Edit,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  buildPendingAttachment,
  revokePendingAttachments,
  type PendingAttachment,
} from "@/lib/attachment-utils";
import { revokeBlobUrl } from "@/lib/blob-urls";
import { PendingAttachments } from "./pending-attachments";
import { useChatStore } from "@/store/chat";
import { socket } from "@/lib/socket";
import { SocketEvent } from "@/lib/socket-events";
import { toast } from "sonner";
import type { PopulatedMessage, PublicUser } from "@/types/chat";
import { editMessage } from "@/api/methods/messages";
import { cn } from "@/lib/utils";

type ChatInputProps = {
  conversationId: string;
  currentUser: PublicUser;
  replyingTo: PopulatedMessage | null;
  onClearReply: () => void;
  editingMessage: PopulatedMessage | null;
  onClearEdit: () => void;
};

const MAX_TOTAL_SIZE_BYTES = 100 * 1024 * 1024;

export function ChatInput({
  conversationId,
  currentUser,
  replyingTo,
  onClearReply,
  editingMessage,
  onClearEdit,
}: ChatInputProps) {
  const [draft, setDraft] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [showAttachMenu, setShowAttachMenu] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingAttachmentsRef = useRef<PendingAttachment[]>([]);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef(0);

  const sendNewMessage = useChatStore((s) => s.sendNewMessage);

  useEffect(() => {
    pendingAttachmentsRef.current = pendingAttachments;
  }, [pendingAttachments]);

  useEffect(() => {
    return () => {
      revokePendingAttachments(pendingAttachmentsRef.current);
      pendingAttachmentsRef.current = [];
    };
  }, []);

  const [prevEditingMessage, setPrevEditingMessage] = useState<PopulatedMessage | null>(null);

  // Pre-fill draft when entering edit mode (synchronized during render to avoid cascading renders)
  if (editingMessage !== prevEditingMessage) {
    setPrevEditingMessage(editingMessage);
    if (editingMessage) {
      setDraft(editingMessage.text ?? "");
    }
  }

  const emitTypingStop = useCallback(() => {
    if (!conversationId) return;
    socket.emit(SocketEvent.CHAT_TYPING_STOP, { conversationId });
  }, [conversationId]);

  const emitTypingStart = useCallback(() => {
    if (!conversationId) return;
    const now = Date.now();
    if (now - lastTypingEmitRef.current < 2000) return;
    lastTypingEmitRef.current = now;
    socket.emit(SocketEvent.CHAT_TYPING_START, { conversationId });
  }, [conversationId]);

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!value.trim()) {
      emitTypingStop();
      return;
    }
    emitTypingStart();
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(emitTypingStop, 2500);
  };

  useEffect(() => {
    return () => {
      emitTypingStop();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [conversationId, emitTypingStop]);

  const handleSend = async () => {
    // EDIT MODE
    if (editingMessage) {
      const text = draft.trim();
      if (!text || text === editingMessage.text) {
        onClearEdit();
        setDraft("");
        return;
      }
      setDraft("");
      onClearEdit();
      try {
        const res = await editMessage(editingMessage._id, text);
        if (res?.data?.message) {
          useChatStore.getState().onMessageEdited(res.data.message);
        }
        toast.success("Message edited");
      } catch {
        toast.error("Failed to edit message");
      }
      return;
    }

    // SEND MODE (existing logic)
    const text = draft.trim();
    if (!text && pendingAttachments.length === 0) return;

    emitTypingStop();

    // Clear draft and files state immediately
    const filesToSend =
      pendingAttachments.length > 0
        ? pendingAttachments.map((item) => item.file)
        : undefined;
    revokePendingAttachments(pendingAttachments);
    pendingAttachmentsRef.current = [];
    setDraft("");
    onClearReply();
    setPendingAttachments([]);
    if (fileInputRef.current) fileInputRef.current.value = "";

    void sendNewMessage(
      conversationId,
      {
        text: text || undefined,
        replyTo: replyingTo?._id,
        replyPreview: replyingTo ?? undefined,
        files: filesToSend,
      },
      currentUser
    );
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape" && editingMessage) {
      onClearEdit();
      setDraft("");
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleAttachmentSelect = (type: "media" | "audio" | "document") => {
    setShowAttachMenu(false);
    if (!fileInputRef.current) return;

    switch (type) {
      case "media":
        fileInputRef.current.accept = "image/*,video/*";
        fileInputRef.current.removeAttribute("capture");
        break;
      case "audio":
        fileInputRef.current.accept = "audio/*";
        fileInputRef.current.removeAttribute("capture");
        break;
      case "document":
        fileInputRef.current.accept = "*/*";
        fileInputRef.current.removeAttribute("capture");
        break;
    }

    setTimeout(() => {
      fileInputRef.current?.click();
    }, 0);
  };

  const onFilesSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosenFiles = Array.from(event.target.files ?? []);
    if (!chosenFiles.length) return;

    let currentTotalSize = pendingAttachments.reduce(
      (sum, item) => sum + item.file.size,
      0
    );
    const nextAttachments: PendingAttachment[] = [...pendingAttachments];
    let skippedSizeLimit = false;

    for (const file of chosenFiles) {
      if (currentTotalSize + file.size > MAX_TOTAL_SIZE_BYTES) {
        skippedSizeLimit = true;
        continue;
      }

      nextAttachments.push(buildPendingAttachment(file));
      currentTotalSize += file.size;
    }

    if (skippedSizeLimit) {
      toast.error("Total upload batch size cannot exceed 100MB.");
    }

    setPendingAttachments(nextAttachments);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeAttachment = (idToRemove: string) => {
    const target = pendingAttachments.find((item) => item.id === idToRemove);
    if (target) {
      revokeBlobUrl(target.previewUrl);
    }
    setPendingAttachments((prev) =>
      prev.filter((item) => item.id !== idToRemove)
    );
  };

  return (
    <footer className="shrink-0 border-t border-border/50 bg-card/40 p-3 backdrop-blur-sm md:p-4">
      <div className="mx-auto max-w-3xl space-y-3">
        {/* Edit preview bar */}
        {editingMessage && (
          <div className="flex animate-in items-center gap-3 rounded-l-none rounded-r-xl border border-l-4 border-y-border/50 border-r-border/50 border-l-amber-500 bg-amber-50/40 px-3 py-2.5 text-sm duration-150 slide-in-from-bottom-2 dark:bg-amber-500/5">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-600 uppercase dark:text-amber-400">
                <Edit className="h-3 w-3" />
                Editing message
              </p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {editingMessage.text}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => {
                onClearEdit();
                setDraft("");
              }}
              className="h-6 w-6 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Reply bar */}
        {replyingTo && (
          <div className="flex animate-in items-center gap-3 rounded-l-none rounded-r-xl border border-l-4 border-y-border/50 border-r-border/50 border-l-primary bg-muted/60 px-3 py-2.5 text-sm duration-150 slide-in-from-bottom-2 dark:bg-muted/30">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold tracking-wider text-primary uppercase">
                Replying to {replyingTo.senderId?.name ?? "Deleted user"}
              </p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {replyingTo.text ||
                  (replyingTo.attachments?.length
                    ? "📎 Attachment"
                    : "Message")}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onClearReply}
              className="h-6 w-6 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Pending files (hidden in edit mode) */}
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

          <div className="relative">
            {showAttachMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowAttachMenu(false)}
                />
                <div className="absolute bottom-14 left-0 z-50 flex w-48 animate-in flex-col gap-1 rounded-xl border border-border bg-popover p-2 shadow-lg zoom-in-95 fade-in">
                  <button
                    onClick={() => handleAttachmentSelect("document")}
                    className="flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors hover:bg-muted"
                  >
                    <FileText className="h-4 w-4 text-purple-500" />
                    Document
                  </button>
                  <button
                    onClick={() => handleAttachmentSelect("media")}
                    className="flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors hover:bg-muted"
                  >
                    <ImageIcon className="h-4 w-4 text-blue-500" />
                    Images & Videos
                  </button>
                  <button
                    onClick={() => handleAttachmentSelect("audio")}
                    className="flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors hover:bg-muted"
                  >
                    <Music className="h-4 w-4 text-emerald-500" />
                    Audio
                  </button>
                </div>
              </>
            )}

            <Button
              type="button"
              variant={showAttachMenu ? "secondary" : "outline"}
              size="icon"
              className="h-11 w-11 shrink-0 rounded-full"
              onClick={() => setShowAttachMenu(!showAttachMenu)}
              disabled={!!editingMessage}
            >
              <Paperclip className="h-4 w-4" />
            </Button>
          </div>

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
            disabled={
              editingMessage
                ? !draft.trim()
                : !draft.trim() && pendingAttachments.length === 0
            }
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
