import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { editMessage } from "@/api/methods/messages";
import {
  buildPendingAttachment,
  revokePendingAttachments,
  type PendingAttachment,
} from "@/lib/attachment-utils";
import { revokeBlobUrl } from "@/lib/blob-urls";
import { socket } from "@/lib/socket";
import { SocketEvent } from "@/lib/socket-events";
import { useChatStore } from "@/store/chat";
import type { PopulatedMessage, PublicUser } from "@/types/chat";

export type ComposerAttachmentType = "media" | "audio" | "document";

const MAX_TOTAL_SIZE_BYTES = 100 * 1024 * 1024;
const ACCEPT_BY_TYPE: Record<ComposerAttachmentType, string> = {
  media: "image/*,video/*",
  audio: "audio/*",
  document: "*/*",
};

type UseChatComposerOptions = {
  conversationId: string;
  currentUser: PublicUser;
  replyingTo: PopulatedMessage | null;
  onClearReply: () => void;
  editingMessage: PopulatedMessage | null;
  onClearEdit: () => void;
};

/**
 * Manages composer draft, typing indicators, pending files, and edit/reply sends.
 */
export function useChatComposer({
  conversationId,
  currentUser,
  replyingTo,
  onClearReply,
  editingMessage,
  onClearEdit,
}: UseChatComposerOptions) {
  const [draft, setDraft] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [prevEditing, setPrevEditing] = useState<PopulatedMessage | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef<PendingAttachment[]>([]);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef(0);
  const sendNewMessage = useChatStore((s) => s.sendNewMessage);

  useEffect(() => {
    pendingRef.current = pendingAttachments;
  }, [pendingAttachments]);

  useEffect(() => {
    return () => {
      revokePendingAttachments(pendingRef.current);
      pendingRef.current = [];
    };
  }, []);

  if (editingMessage !== prevEditing) {
    setPrevEditing(editingMessage);
    if (editingMessage) setDraft(editingMessage.text ?? "");
  }

  const emitTypingStop = useCallback(() => {
    if (conversationId) socket.emit(SocketEvent.CHAT_TYPING_STOP, { conversationId });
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
      lastTypingEmitRef.current = 0;
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [conversationId, emitTypingStop]);

  const handleCancelEdit = () => {
    onClearEdit();
    setDraft("");
  };

  const handleSend = async () => {
    const text = draft.trim();
    if (editingMessage) {
      if (!text || text === editingMessage.text) {
        handleCancelEdit();
        return;
      }
      handleCancelEdit();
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

    if (!text && pendingAttachments.length === 0) return;
    emitTypingStop();

    const files = pendingAttachments.length
      ? pendingAttachments.map((item) => item.file)
      : undefined;
    revokePendingAttachments(pendingAttachments);
    pendingRef.current = [];
    setDraft("");
    onClearReply();
    setPendingAttachments([]);
    if (fileInputRef.current) fileInputRef.current.value = "";

    void sendNewMessage(
      conversationId,
      { text: text || undefined, replyTo: replyingTo?._id, replyPreview: replyingTo ?? undefined, files },
      currentUser
    );
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape" && editingMessage) {
      handleCancelEdit();
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleAttachmentSelect = (type: ComposerAttachmentType) => {
    setShowAttachMenu(false);
    if (!fileInputRef.current) return;
    fileInputRef.current.accept = ACCEPT_BY_TYPE[type];
    fileInputRef.current.removeAttribute("capture");
    setTimeout(() => fileInputRef.current?.click(), 0);
  };

  const onFilesSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosenFiles = Array.from(event.target.files ?? []);
    if (!chosenFiles.length) return;

    let totalSize = pendingAttachments.reduce((sum, item) => sum + item.file.size, 0);
    const next = [...pendingAttachments];
    let skipped = false;

    for (const file of chosenFiles) {
      if (totalSize + file.size > MAX_TOTAL_SIZE_BYTES) {
        skipped = true;
        continue;
      }
      next.push(buildPendingAttachment(file));
      totalSize += file.size;
    }

    if (skipped) toast.error("Total upload batch size cannot exceed 100MB.");
    setPendingAttachments(next);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeAttachment = (idToRemove: string) => {
    const target = pendingAttachments.find((item) => item.id === idToRemove);
    if (target) revokeBlobUrl(target.previewUrl);
    setPendingAttachments((prev) => prev.filter((item) => item.id !== idToRemove));
  };

  const canSend = editingMessage
    ? Boolean(draft.trim())
    : Boolean(draft.trim()) || pendingAttachments.length > 0;

  return {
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
  };
}
