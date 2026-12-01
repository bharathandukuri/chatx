import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Paperclip,
  Send,
  X,
  FileText,
  Image as ImageIcon,
  Music,
  Play,
  Pause,
  Edit,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { revokeBlobUrl } from "@/lib/blob-urls";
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

function AudioPreviewPlayer({ url, name }: { url: string; name: string }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => setIsPlaying(false);
    const handlePause = () => setIsPlaying(false);
    const handlePlay = () => setIsPlaying(true);

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("play", handlePlay);

    return () => {
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("play", handlePlay);
    };
  }, []);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      void audioRef.current.play();
    }
  };

  return (
    <div className="flex w-56 shrink-0 items-center gap-3 rounded-xl border border-border/80 bg-muted/40 p-2 text-sm shadow-xs transition-colors hover:bg-muted/60">
      <audio ref={audioRef} src={url} className="hidden" />
      <Button
        type="button"
        variant="secondary"
        size="icon"
        onClick={togglePlay}
        className="h-8 w-8 shrink-0 rounded-lg bg-emerald-500/10 text-emerald-600 shadow-xs transition-all hover:bg-emerald-500 hover:text-white"
      >
        {isPlaying ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="ml-0.5 h-4 w-4 fill-current" />
        )}
      </Button>
      <div className="flex min-h-8 min-w-0 flex-1 flex-col justify-center">
        <span className="truncate text-xs font-medium tracking-tight text-foreground">
          {name}
        </span>
        <span className="text-[10px] font-normal text-muted-foreground/80">
          {isPlaying ? "Playing preview..." : "Audio attachment"}
        </span>
      </div>
    </div>
  );
}

function VideoPreviewPlayer({ url }: { url: string }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      void videoRef.current.play();
      setIsPlaying(true);
    }
  };

  return (
    <div
      className="group/video relative h-20 w-20 cursor-pointer overflow-hidden rounded-xl border border-border bg-black shadow-xs transition-all hover:border-muted-foreground/30"
      onClick={togglePlay}
    >
      <video
        ref={videoRef}
        src={url}
        className="h-full w-full object-cover"
        preload="metadata"
        playsInline
      />
      <div
        className={`absolute inset-0 flex items-center justify-center bg-black/30 transition-opacity ${isPlaying ? "opacity-0 group-hover/video:opacity-100" : "opacity-100"}`}
      >
        <div className="rounded-full bg-background/90 p-1.5 text-foreground shadow-sm transition-transform group-hover/video:scale-105">
          {isPlaying ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          )}
        </div>
      </div>
    </div>
  );
}

export function ChatInput({
  conversationId,
  currentUser,
  replyingTo,
  onClearReply,
  editingMessage,
  onClearEdit,
}: ChatInputProps) {
  const [draft, setDraft] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [showAttachMenu, setShowAttachMenu] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef<string[]>([]);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef(0);

  const sendNewMessage = useChatStore((s) => s.sendNewMessage);

  useEffect(() => {
    previewUrlsRef.current = previewUrls;
  }, [previewUrls]);

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => revokeBlobUrl(url));
      previewUrlsRef.current = [];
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
    if (!text && pendingFiles.length === 0) return;

    emitTypingStop();

    // Clear draft and files state immediately
    const filesToSend = pendingFiles.length > 0 ? pendingFiles : undefined;
    previewUrls.forEach((url) => revokeBlobUrl(url));
    previewUrlsRef.current = [];
    setDraft("");
    onClearReply();
    setPendingFiles([]);
    setPreviewUrls([]);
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

    let currentTotalSize = pendingFiles.reduce((sum, f) => sum + f.size, 0);
    const acceptedFiles: File[] = [...pendingFiles];
    const newPreviewUrls: string[] = [...previewUrls];

    let skippedSizeLimit = false;

    for (const file of chosenFiles) {
      if (currentTotalSize + file.size > MAX_TOTAL_SIZE_BYTES) {
        skippedSizeLimit = true;
        continue;
      }

      acceptedFiles.push(file);
      currentTotalSize += file.size;

      if (
        file.type.startsWith("image/") ||
        file.type.startsWith("video/") ||
        file.type.startsWith("audio/")
      ) {
        newPreviewUrls.push(URL.createObjectURL(file));
      } else {
        newPreviewUrls.push("");
      }
    }

    if (skippedSizeLimit) {
      toast.error("Total upload batch size cannot exceed 100MB.");
    }

    setPendingFiles(acceptedFiles);
    setPreviewUrls(newPreviewUrls);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (indexToRemove: number) => {
    if (previewUrls[indexToRemove]) {
      URL.revokeObjectURL(previewUrls[indexToRemove]);
    }
    setPendingFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setPreviewUrls((prev) => prev.filter((_, idx) => idx !== indexToRemove));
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
        {!editingMessage && pendingFiles.length > 0 && (
          <div className="no-scrollbar flex w-full items-center gap-3 overflow-x-auto pt-1 pb-2">
            {pendingFiles.map((file, i) => {
              const isImage = file.type.startsWith("image/");
              const isVideo = file.type.startsWith("video/");
              const isAudio = file.type.startsWith("audio/");
              const mediaUrl = previewUrls[i];

              return (
                <div
                  key={`${file.name}-${i}`}
                  className="group relative flex shrink-0 items-center select-none"
                >
                  {isImage && mediaUrl && (
                    <div className="h-20 w-20 overflow-hidden rounded-xl border border-border bg-muted shadow-xs transition-all hover:border-muted-foreground/30">
                      <img
                        src={mediaUrl}
                        alt="upload-preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  {isVideo && mediaUrl && <VideoPreviewPlayer url={mediaUrl} />}

                  {isAudio && mediaUrl && (
                    <AudioPreviewPlayer url={mediaUrl} name={file.name} />
                  )}

                  {!isImage && !isVideo && !isAudio && (
                    <div className="flex w-44 items-center gap-2 rounded-xl border border-border/80 bg-muted/40 p-2 text-sm shadow-xs">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                        <FileText className="h-4 w-4" />
                      </div>
                      <span className="truncate pr-1 text-xs font-medium text-foreground">
                        {file.name}
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    className="absolute -top-1.5 -right-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-background/95 text-muted-foreground opacity-100 shadow-xs transition-all hover:scale-105 hover:text-foreground md:opacity-0 md:group-hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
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
                : !draft.trim() && pendingFiles.length === 0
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
