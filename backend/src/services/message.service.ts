import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { FileSubDocument } from "@/models/file.model";
import { emitToConversation, emitToUser, SocketEvent } from "@/socket";
import {
  getFileStorageKey,
  resolveAttachmentCategory,
  storage,
} from "@/storage";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/app-error";
import { MESSAGE_POPULATE, populateMessage } from "@/utils/message-populate";

export async function assertParticipant(
  conversationId: string,
  userId: string,
) {
  const conversation = await Conversation.findById(conversationId);

  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  if (!conversation.participants.some((p) => p.toString() === userId)) {
    throw new ForbiddenError(
      "You are not a participant in this conversation",
      "UNAUTHORIZED",
    );
  }

  return conversation;
}
export async function sendMessage(params: {
  conversationId: string;
  userId: string;
  text?: string;
  replyTo?: string;
  files?: Express.Multer.File[];
  localId?: string;
}): Promise<any> {
  const { conversationId, userId, text, replyTo, files = [], localId } = params;

  if (!text && files.length === 0) {
    throw new BadRequestError(
      "Message must have text or attachments",
      "VALIDATION_ERROR",
    );
  }

  const conversation = await assertParticipant(conversationId, userId);

  if (!conversation.isGroup) {
    const otherParticipantId = conversation.participants.find(
      (p) => p.toString() !== userId,
    );
    if (otherParticipantId) {
      const { User } = await import("@/models/user.model");
      const currentUser = await User.findById(userId, { blockedUsers: 1 });
      const otherUser = await User.findById(otherParticipantId, {
        blockedUsers: 1,
      });
      if (otherUser?.blockedUsers.some((id) => id.toString() === userId)) {
        throw new BadRequestError(
          "You cannot send messages to this user because they have blocked you.",
          "USER_BLOCKED",
        );
      }
    }
  }

  let attachments: FileSubDocument[] | undefined;
  const savedKeys: string[] = [];

  try {
    if (replyTo) {
      const parent = await Message.findOne({
        _id: replyTo,
        conversationId: conversation._id,
      });
      if (!parent) {
        throw new NotFoundError(
          "Reply message not found",
          "MESSAGE_NOT_FOUND",
        );
      }
    }

    if (files.length > 0) {
      attachments = [];

      emitToUser(userId, SocketEvent.CHAT_UPLOAD_PROGRESS, {
        localId,
        progress: 90,
        phase: "processing",
      });

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const category = resolveAttachmentCategory(file.mimetype);
        const stored = await storage.save(file, category);
        savedKeys.push(stored.key);

        attachments.push(stored as unknown as FileSubDocument);

        const stepProgress = Math.round(90 + ((i + 1) / files.length) * 9);

        emitToUser(userId, SocketEvent.CHAT_UPLOAD_PROGRESS, {
          localId,
          progress: stepProgress,
          phase: "processing",
        });
      }
    }

    const message = await Message.create({
      senderId: userId,
      conversationId: conversation._id,
      text: text || undefined,
      replyTo,
      attachments,
    });

    conversation.lastMessage = message._id;
    await conversation.save();

    const populatedMessage = await populateMessage(message._id);

    if (!populatedMessage) {
      throw new NotFoundError("Message not found", "MESSAGE_NOT_FOUND");
    }

    const messageObj = {
      ...populatedMessage.toObject(),
      localId,
    };

    for (const participant of conversation.participants) {
      const pid = participant.toString();
      if (pid !== userId) {
        emitToUser(pid, SocketEvent.CHAT_NEW_MESSAGE, messageObj);
      }
    }

    return messageObj;
  } catch (err) {
    if (savedKeys.length > 0) {
      await storage
        .deleteMany(savedKeys)
        .catch((cleanupErr) =>
          console.error("Failed to rollback saved message attachments:", cleanupErr),
        );
    }
    throw err;
  }
}

function filterVisibleReadBy<T>(
  readByList: T[] | undefined,
  readReceiptsMap: Map<string, boolean>,
): T[] {
  return (readByList || []).filter((rId: any) => {
    const rIdStr = rId?._id?.toString() || rId?.toString();
    if (!rIdStr) return false;
    return readReceiptsMap.get(rIdStr) !== false;
  });
}

export async function getMessages(
  conversationId: string,
  userId: string,
  cursor?: string,
  limit: number = 50,
): Promise<{ messages: any[]; nextCursor: string | null }> {
  await assertParticipant(conversationId, userId);

  const query: Record<string, unknown> = {
    conversationId,
    isDeleted: false,
  };

  if (cursor) {
    query.createdAt = { $lt: new Date(cursor) };
  }

  const messages = await Message.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate([...MESSAGE_POPULATE]);

  const nextCursor =
    messages.length === limit
      ? messages[messages.length - 1].createdAt.toISOString()
      : null;

  const { User } = await import("@/models/user.model");
  const conversation =
    await Conversation.findById(conversationId).select("participants");
  const participants = await User.find(
    { _id: { $in: conversation?.participants || [] } },
    { privacyReadReceipts: 1 },
  );

  const readReceiptsMap = new Map<string, boolean>();
  participants.forEach((p) => {
    readReceiptsMap.set(p._id.toString(), p.privacyReadReceipts !== false);
  });

  const filteredMessages = messages.map((m) => {
    const msgObj = m.toObject();

    msgObj.readBy = filterVisibleReadBy(msgObj.readBy, readReceiptsMap);

    if (msgObj.replyTo && typeof msgObj.replyTo === "object") {
      const replyObj = msgObj.replyTo as any;
      replyObj.readBy = filterVisibleReadBy(replyObj.readBy, readReceiptsMap);
    }

    return msgObj;
  });

  return { messages: filteredMessages.reverse(), nextCursor };
}

export async function markMessagesRead(
  conversationId: string,
  userId: string,
): Promise<{ modifiedCount: number }> {
  await assertParticipant(conversationId, userId);

  const result = await Message.updateMany(
    {
      conversationId,
      senderId: { $ne: userId },
      readBy: { $ne: userId },
    },
    { $addToSet: { readBy: userId } },
  );

  if (result.modifiedCount > 0) {
    const { User } = await import("@/models/user.model");
    const reader = await User.findById(userId).select("privacyReadReceipts");
    const readerHasReceipts = reader?.privacyReadReceipts !== false;

    if (readerHasReceipts) {
      const conversation =
        await Conversation.findById(conversationId).select("participants");
      const participants = await User.find(
        { _id: { $in: conversation?.participants || [] } },
        { privacyReadReceipts: 1 },
      );

      for (const p of participants) {
        const pIdStr = p._id.toString();
        emitToUser(pIdStr, SocketEvent.CHAT_MESSAGES_READ, {
          conversationId,
          userId,
          readAt: new Date().toISOString(),
        });
      }
    }
  }

  return { modifiedCount: result.modifiedCount };
}

export async function editMessage(
  messageId: string,
  userId: string,
  text: string,
): Promise<{ message: any }> {
  if (!text) {
    throw new BadRequestError("Message text is required", "VALIDATION_ERROR");
  }

  const message = await Message.findById(messageId);
  if (!message) {
    throw new NotFoundError("Message not found", "MESSAGE_NOT_FOUND");
  }

  if (message.senderId?.toString() !== userId) {
    throw new ForbiddenError(
      "Cannot edit someone else's message",
      "UNAUTHORIZED",
    );
  }

  if (message.isDeleted) {
    throw new BadRequestError("Cannot edit a deleted message", "BAD_REQUEST");
  }

  message.text = text;
  message.isEdited = true;
  await message.save();

  const populated = await populateMessage(message._id.toString());
  if (populated) {
    emitToConversation(
      message.conversationId.toString(),
      SocketEvent.CHAT_MESSAGE_EDITED,
      populated,
    );
  }

  return { message: populated };
}

export async function deleteMessage(
  messageId: string,
  userId: string,
): Promise<{ message: any }> {
  const message = await Message.findById(messageId);
  if (!message) {
    throw new NotFoundError("Message not found", "MESSAGE_NOT_FOUND");
  }

  if (message.senderId?.toString() !== userId) {
    throw new ForbiddenError(
      "Cannot delete someone else's message",
      "UNAUTHORIZED",
    );
  }

  const keys = (message.attachments ?? [])
    .map((a) => getFileStorageKey(a))
    .filter(Boolean) as string[];

  message.isDeleted = true;
  message.text = "";
  message.attachments = [];
  await message.save();

  if (keys.length > 0) {
    storage.deleteMany(keys).catch((err) =>
      console.error("Media cleanup failed:", err),
    );
  }

  const populated = await populateMessage(message._id.toString());
  if (populated) {
    emitToConversation(
      message.conversationId.toString(),
      SocketEvent.CHAT_MESSAGE_DELETED,
      populated,
    );
  }

  return { message: populated };
}

export async function reactToMessage(
  messageId: string,
  userId: string,
  emoji: string,
): Promise<{ message: any }> {
  if (!emoji) {
    throw new BadRequestError("Emoji reaction is required", "VALIDATION_ERROR");
  }

  const message = await Message.findById(messageId);
  if (!message) {
    throw new NotFoundError("Message not found", "MESSAGE_NOT_FOUND");
  }

  await assertParticipant(message.conversationId.toString(), userId);

  if (!message.reactions) message.reactions = [];

  const existingIndex = message.reactions.findIndex(
    (r) => r.userId?.toString() === userId,
  );

  if (existingIndex > -1) {
    const existing = message.reactions[existingIndex];
    if (existing.emoji === emoji) {
      message.reactions.splice(existingIndex, 1);
    } else {
      message.reactions[existingIndex].emoji = emoji;
    }
  } else {
    message.reactions.push({
      userId: userId as any,
      emoji,
    });
  }

  message.markModified("reactions");
  await message.save();

  const populated = await populateMessage(message._id.toString());
  if (populated) {
    emitToConversation(
      message.conversationId.toString(),
      SocketEvent.CHAT_MESSAGE_REACTED,
      populated,
    );
  }

  return { message: populated };
}
