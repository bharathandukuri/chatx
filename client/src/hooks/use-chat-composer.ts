import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import { toast } from "sonner";
import { useGetBlockedUsers, useUnblockUser } from "@/api/hooks/user";
import { editMessage } from "@/api/methods/messages";
import { useIsMobileViewport, useIsTouchDevice } from "@/hooks/use-media-query";
import { showApiError } from "@/lib/api-error";
import {
  ACCEPT_BY_COMPOSER_CATEGORY,
  formatRejectedAttachmentsMessage,
  validateAttachmentBatch,
  type ComposerAttachmentCategory,
} from "@/lib/attachment-validation";
import {
  buildPendingAttachment,
  getAttachmentKind,
  getFileUrl,
  revokePendingAttachments,
  type PendingAttachment,
} from "@/lib/attachment-utils";
import { revokeBlobUrl } from "@/lib/blob-urls";
import { getOtherParticipant } from "@/lib/chat-utils";
import {
  extractClipboardFiles,
  insertTextAtCaret,
  shouldSubmitComposerKey,
} from "@/lib/composer-utils";
import {
  clearConversationDraft,
  getConversationDraft,
  setConversationDraft,
} from "@/lib/draft-store";
import { socket } from "@/lib/socket";
import { SocketEvent } from "@/lib/socket-events";
import type { UploadingAttachmentItem } from "@/pages/dashboard/pending-attachments";
import { useChatStore } from "@/store/chat";
import type {
  MessageWithStatus,
  PopulatedConversation,
  PopulatedMessage,
  PublicUser,
} from "@/types/chat";

const MAX_COMPOSER_HEIGHT_PX = 160; // ~6 lines including vertical padding

type UseChatComposerOptions = {
  conversation: PopulatedConversation;
  currentUser: PublicUser;
  replyingTo: PopulatedMessage | null;
  onClearReply: () => void;
  editingMessage: PopulatedMessage | null;
  onClearEdit: () => void;
};

/**
 * Manages auto-growing textarea sizing, in-memory per-conversation drafts,
 * caret-aware emoji insertion, shared attachment validation, paste/drop,
 * typing indicators, upload cancellation, and disabled-reason messaging.
 */
export function useChatComposer({
  conversation,
  currentUser,
  replyingTo,
  onClearReply,
  editingMessage,
  onClearEdit,
}: UseChatComposerOptions) {
  const conversationId = conversation._id;
  const isTouchDevice = useIsTouchDevice();
  const isMobileViewport = useIsMobileViewport();

  const [draft, setDraft] = useState<string>(() =>
    getConversationDraft(conversationId)
  );
  const [pendingAttachments, setPendingAttachments] = useState<
    PendingAttachment[]
  >([]);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [isEmojiOpen, setIsEmojiOpen] = useState(false);
  const [prevEditing, setPrevEditing] = useState<PopulatedMessage | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingRef = useRef<PendingAttachment[]>([]);
  const selectionRef = useRef<{ start: number; end: number }>({
    start: draft.length,
    end: draft.length,
  });
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef(0);
  const isComposingRef = useRef(false);

  const sendNewMessage = useChatStore((s) => s.sendNewMessage);
  const cancelMessageSend = useChatStore((s) => s.cancelMessageSend);
  const conversationMessages = useChatStore(
    (s) => s.messages[conversationId]?.messages
  );

  const { data: blockedUsersData } = useGetBlockedUsers();
  const unblockMutation = useUnblockUser();

  const otherParticipant = useMemo(
    () =>
      conversation.isGroup
        ? null
        : getOtherParticipant(conversation.participants, currentUser._id),
    [conversation.isGroup, conversation.participants, currentUser._id]
  );

  const isBlockedByCurrentUser = useMemo(() => {
    if (conversation.isGroup || !otherParticipant) return false;
    return (blockedUsersData?.data?.blockedUsers ?? []).some(
      (user) => user?._id === otherParticipant._id
    );
  }, [conversation.isGroup, otherParticipant, blockedUsersData]);

  const isRemovedFromGroup = useMemo(() => {
    if (!conversation.isGroup) return false;
    return !conversation.participants.some(
      (participant) => participant && participant._id === currentUser._id
    );
  }, [conversation.isGroup, conversation.participants, currentUser._id]);

  const disabledReason = isBlockedByCurrentUser
    ? "You blocked this user. Unblock to send messages."
    : isRemovedFromGroup
      ? "You are no longer a member of this group."
      : null;

  const isComposerDisabled = Boolean(disabledReason);

  // Sync draft when entering or leaving message edit mode cleanly without effect setState
  if (editingMessage !== prevEditing) {
    setPrevEditing(editingMessage);
    if (editingMessage) {
      setDraft(editingMessage.text ?? "");
    } else if (prevEditing) {
      setDraft(getConversationDraft(conversationId));
    }
  }

  useEffect(() => {
    if (!editingMessage) return;
    const len = (editingMessage.text ?? "").length;
    selectionRef.current = { start: len, end: len };
    const raf = requestAnimationFrame(() => textareaRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [editingMessage]);

  useEffect(() => {
    pendingRef.current = pendingAttachments;
  }, [pendingAttachments]);

  useEffect(() => {
    return () => {
      revokePendingAttachments(pendingRef.current);
      pendingRef.current = [];
    };
  }, []);

  // Recompute auto-growing height cleanly from 1 to 6 lines whenever draft changes
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_COMPOSER_HEIGHT_PX)}px`;
  }, [draft, isComposerDisabled]);

  const uploadingItems = useMemo<UploadingAttachmentItem[]>(() => {
    if (!conversationMessages?.length) return [];
    const items: UploadingAttachmentItem[] = [];

    for (const message of conversationMessages) {
      const statusMsg = message as MessageWithStatus;
      if (statusMsg.status !== "sending" || !statusMsg.localId) continue;
      if (!statusMsg.attachments?.length) continue;

      statusMsg.attachments.forEach((att, idx) => {
        items.push({
          id: `${statusMsg.localId}:${idx}`,
          localId: statusMsg.localId!,
          fileName: att.name || "Attachment",
          size: att.size,
          kind: getAttachmentKind(att.type, att.url),
          previewUrl: getFileUrl(att.url),
          progress: statusMsg.progress ?? 0,
        });
      });
    }

    return items;
  }, [conversationMessages]);

  const emitTypingStop = useCallback(() => {
    if (conversationId) {
      socket.emit(SocketEvent.CHAT_TYPING_STOP, { conversationId });
    }
  }, [conversationId]);

  const emitTypingStart = useCallback(() => {
    if (!conversationId || isComposerDisabled) return;
    const now = Date.now();
    if (now - lastTypingEmitRef.current < 2000) return;
    lastTypingEmitRef.current = now;
    socket.emit(SocketEvent.CHAT_TYPING_START, { conversationId });
  }, [conversationId, isComposerDisabled]);

  useEffect(() => {
    return () => {
      emitTypingStop();
      lastTypingEmitRef.current = 0;
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [conversationId, emitTypingStop]);

  const syncSelection = (
    event?: SyntheticEvent<HTMLTextAreaElement, Event>
  ) => {
    const target = event?.currentTarget ?? textareaRef.current;
    if (!target) return;
    selectionRef.current = {
      start: target.selectionStart ?? target.value.length,
      end: target.selectionEnd ?? target.value.length,
    };
  };

  const handleDraftChange = (value: string) => {
    if (isComposerDisabled) return;
    setDraft(value);
    syncSelection();

    if (!editingMessage) {
      setConversationDraft(conversationId, value);
    }

    if (!value.trim()) {
      emitTypingStop();
      return;
    }

    emitTypingStart();
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(emitTypingStop, 2500);
  };

  const insertEmoji = useCallback(
    (emoji: string) => {
      if (isComposerDisabled) return;
      const el = textareaRef.current;
      const start = el ? (el.selectionStart ?? selectionRef.current.start) : selectionRef.current.start;
      const end = el ? (el.selectionEnd ?? selectionRef.current.end) : selectionRef.current.end;

      setDraft((prev) => {
        const { nextValue, nextCursor } = insertTextAtCaret({
          value: prev,
          selectionStart: start,
          selectionEnd: end,
          insert: emoji,
        });
        selectionRef.current = { start: nextCursor, end: nextCursor };

        if (!editingMessage) {
          setConversationDraft(conversationId, nextValue);
        }

        requestAnimationFrame(() => {
          const target = textareaRef.current;
          if (!target) return;
          if (!isMobileViewport) {
            target.focus();
          }
          target.setSelectionRange(nextCursor, nextCursor);
        });

        return nextValue;
      });
    },
    [conversationId, editingMessage, isComposerDisabled, isMobileViewport]
  );

  const focusTextarea = useCallback(() => {
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const pos = Math.min(selectionRef.current.end, el.value.length);
      el.setSelectionRange(pos, pos);
    });
  }, []);

  const handleCancelEdit = useCallback(() => {
    onClearEdit();
  }, [onClearEdit]);

  const attachFiles = useCallback(
    (candidateFiles: readonly File[]) => {
      if (isComposerDisabled || editingMessage || !candidateFiles.length) return;

      const { accepted, rejected } = validateAttachmentBatch(
        candidateFiles,
        pendingRef.current.length
      );

      if (rejected.length > 0) {
        toast.error(formatRejectedAttachmentsMessage(rejected));
      }

      if (accepted.length === 0) return;

      const built = accepted.map((file) => buildPendingAttachment(file));
      setPendingAttachments((prev) => [...prev, ...built]);
    },
    [editingMessage, isComposerDisabled]
  );

  const handleSend = async () => {
    if (isComposerDisabled) return;

    const text = draft.trim();
    if (editingMessage) {
      if (!text || text === editingMessage.text) {
        handleCancelEdit();
        return;
      }
      handleCancelEdit();
      setIsEmojiOpen(false);
      emitTypingStop();
      try {
        const res = await editMessage(editingMessage._id, text);
        if (res?.data?.message) {
          useChatStore.getState().onMessageEdited(res.data.message);
        }
        toast.success("Message edited");
      } catch (err) {
        showApiError(err, "Failed to edit message");
      }
      return;
    }

    if (!text && pendingAttachments.length === 0) return;
    emitTypingStop();
    setIsEmojiOpen(false);

    const files = pendingAttachments.length
      ? pendingAttachments.map((item) => item.file)
      : undefined;

    revokePendingAttachments(pendingAttachments);
    pendingRef.current = [];
    clearConversationDraft(conversationId);
    setDraft("");
    selectionRef.current = { start: 0, end: 0 };
    onClearReply();
    setPendingAttachments([]);
    if (fileInputRef.current) fileInputRef.current.value = "";

    void sendNewMessage(
      conversationId,
      {
        text: text || undefined,
        replyTo: replyingTo?._id,
        replyPreview: replyingTo ?? undefined,
        files,
      },
      currentUser
    );
  };

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
  }, []);

  const handleCompositionEnd = useCallback(() => {
    isComposingRef.current = false;
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape") {
      if (isEmojiOpen) {
        event.preventDefault();
        setIsEmojiOpen(false);
        focusTextarea();
        return;
      }
      if (editingMessage) {
        event.preventDefault();
        handleCancelEdit();
        return;
      }
      if (replyingTo) {
        event.preventDefault();
        onClearReply();
        return;
      }
    }

    if (
      shouldSubmitComposerKey({
        key: event.key,
        shiftKey: event.shiftKey,
        isComposing: event.nativeEvent.isComposing || isComposingRef.current,
        keyCode: event.keyCode,
        isTouchDevice,
      })
    ) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleAttachmentSelect = (category: ComposerAttachmentCategory) => {
    if (isComposerDisabled || editingMessage) return;
    setShowAttachMenu(false);
    if (!fileInputRef.current) return;
    fileInputRef.current.accept = ACCEPT_BY_COMPOSER_CATEGORY[category];
    fileInputRef.current.removeAttribute("capture");
    setTimeout(() => fileInputRef.current?.click(), 0);
  };

  const onFilesSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const chosenFiles = Array.from(event.target.files ?? []);
    if (chosenFiles.length > 0) {
      attachFiles(chosenFiles);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedFiles = extractClipboardFiles(event.clipboardData);
    if (pastedFiles.length === 0) return;
    event.preventDefault();
    attachFiles(pastedFiles);
  };

  const removeAttachment = (idToRemove: string) => {
    const target = pendingAttachments.find((item) => item.id === idToRemove);
    if (target) revokeBlobUrl(target.previewUrl);
    setPendingAttachments((prev) =>
      prev.filter((item) => item.id !== idToRemove)
    );
  };

  const cancelUpload = useCallback(
    (localId: string) => {
      cancelMessageSend(conversationId, localId);
    },
    [cancelMessageSend, conversationId]
  );

  const handleUnblockPeer = useCallback(async () => {
    if (!otherParticipant) return;
    try {
      await unblockMutation.mutateAsync(otherParticipant._id);
      toast.success("User unblocked");
    } catch (err) {
      showApiError(err, "Failed to unblock user");
    }
  }, [otherParticipant, unblockMutation]);

  const canSend =
    !isComposerDisabled &&
    (editingMessage
      ? Boolean(draft.trim())
      : Boolean(draft.trim()) || pendingAttachments.length > 0);

  return {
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
    canUnblockInline: isBlockedByCurrentUser && Boolean(otherParticipant),
    isUnblocking: unblockMutation.isPending,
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
    attachFiles,
    removeAttachment,
    cancelUpload,
  };
}
