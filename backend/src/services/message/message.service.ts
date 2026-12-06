import mongoose from "mongoose";
import { Conversation } from "@/models/conversation.model";
import { FileSubDocument } from "@/models/file.model";
import { Message } from "@/models/message.model";
import { emitToUser, SocketEvent } from "@/socket";
import { resolveAttachmentCategory, storage } from "@/storage";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/app-error";
import { encodeMessageCursor, parseMessageCursor } from "@/utils/message-cursor";
import { MESSAGE_POPULATE, populateMessage } from "@/utils/message-populate";

/** Verifies that a user belongs to the target conversation and returns the conversation document. */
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

/** Validates block rules and reply targets, uploads attachments with rollback protection, and sends a message. */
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
      emitToUser(pid, SocketEvent.CHAT_NEW_MESSAGE, messageObj);
    }

    return messageObj;
  } catch (err) {
    if (savedKeys.length > 0) {
      await storage
        .deleteMany(savedKeys)
        .catch((cleanupErr) =>
          console.error(
            "Failed to rollback saved message attachments:",
            cleanupErr,
          ),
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

/** Fetches paginated non-deleted messages for a conversation while filtering read receipts per privacy preferences. */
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
    const parsed = parseMessageCursor(cursor);
    if (!parsed) {
      throw new BadRequestError("Invalid pagination cursor", "VALIDATION_ERROR");
    }

    if (parsed.id) {
      query.$or = [
        { createdAt: { $lt: parsed.createdAt } },
        {
          createdAt: parsed.createdAt,
          _id: { $lt: new mongoose.Types.ObjectId(parsed.id) },
        },
      ];
    } else {
      query.createdAt = { $lt: parsed.createdAt };
    }
  }

  const rawMessages = await Message.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .populate([...MESSAGE_POPULATE]);

  const hasMore = rawMessages.length > limit;
  const messages = hasMore ? rawMessages.slice(0, limit) : rawMessages;

  const oldestMessage = messages[messages.length - 1];
  const nextCursor =
    hasMore && oldestMessage
      ? encodeMessageCursor(oldestMessage.createdAt, oldestMessage._id.toString())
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

/** Marks unread messages from other senders in a conversation as read by the user and notifies participants. */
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

const MEDIA_MIME_REGEX = /^(image|video)\//i;
const MEDIA_EXT_REGEX = /\.(png|jpe?g|gif|webp|avif|mp4|webm|mov|mkv)$/i;
const AUDIO_MIME_REGEX = /^audio\//i;
const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|m4a|aac)$/i;

export type ConversationMediaKind = "media" | "files";

function matchesMediaKind(
  file: { type?: string; url?: string; name?: string },
  kind: ConversationMediaKind,
): boolean {
  const mime = (file.type ?? "").toLowerCase();
  const target = file.url || file.name || "";
  const isVisualMedia =
    MEDIA_MIME_REGEX.test(mime) || MEDIA_EXT_REGEX.test(target);
  if (kind === "media") return isVisualMedia;
  const isAudio = AUDIO_MIME_REGEX.test(mime) || AUDIO_EXT_REGEX.test(target);
  return !isVisualMedia && !isAudio;
}

/**
 * Returns cursor-paginated shared visual media or document files for a
 * conversation, enforcing participant membership and excluding deleted messages.
 */
export async function getConversationMedia(params: {
  conversationId: string;
  userId: string;
  kind?: ConversationMediaKind;
  cursor?: string;
  limit?: number;
}) {
  const {
    conversationId,
    userId,
    kind = "media",
    cursor,
    limit = 20,
  } = params;

  const conversation = await assertParticipant(conversationId, userId);

  const elemMatchFilter =
    kind === "media"
      ? {
          $or: [
            { type: { $regex: MEDIA_MIME_REGEX } },
            { url: { $regex: MEDIA_EXT_REGEX } },
          ],
        }
      : {
          type: { $not: /^(image|video|audio)\//i },
          url: {
            $not: /\.(png|jpe?g|gif|webp|avif|mp4|webm|mov|mkv|mp3|wav|ogg|m4a|aac)$/i,
          },
        };

  const baseMatch: Record<string, any> = {
    conversationId: conversation._id,
    isDeleted: { $ne: true },
  };

  const pagedQuery: Record<string, any> = {
    ...baseMatch,
    attachments: { $elemMatch: elemMatchFilter },
  };

  if (cursor) {
    const parsed = parseMessageCursor(cursor);
    if (!parsed) {
      throw new BadRequestError("Invalid pagination cursor", "VALIDATION_ERROR");
    }

    if (parsed.id) {
      pagedQuery.$or = [
        { createdAt: { $lt: parsed.createdAt } },
        {
          createdAt: parsed.createdAt,
          _id: { $lt: new mongoose.Types.ObjectId(parsed.id) },
        },
      ];
    } else {
      pagedQuery.createdAt = { $lt: parsed.createdAt };
    }
  }

  const aggregateAttachmentMatch =
    kind === "media"
      ? {
          $or: [
            { "attachments.type": { $regex: MEDIA_MIME_REGEX } },
            { "attachments.url": { $regex: MEDIA_EXT_REGEX } },
          ],
        }
      : {
          "attachments.type": { $not: /^(image|video|audio)\//i },
          "attachments.url": {
            $not: /\.(png|jpe?g|gif|webp|avif|mp4|webm|mov|mkv|mp3|wav|ogg|m4a|aac)$/i,
          },
        };

  const [rawMessages, countRows] = await Promise.all([
    Message.find(pagedQuery)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .populate("senderId", "name username avatar"),
    Message.aggregate<{ total: number }>([
      { $match: baseMatch },
      { $unwind: "$attachments" },
      { $match: aggregateAttachmentMatch },
      { $count: "total" },
    ]),
  ]);

  const hasMore = rawMessages.length > limit;
  const pageMessages = hasMore ? rawMessages.slice(0, limit) : rawMessages;
  const oldestMessage = pageMessages[pageMessages.length - 1];
  const nextCursor =
    hasMore && oldestMessage
      ? encodeMessageCursor(oldestMessage.createdAt, oldestMessage._id.toString())
      : null;

  const items = pageMessages.flatMap((message) => {
    const msgObj = message.toObject() as {
      _id: mongoose.Types.ObjectId;
      createdAt: Date;
      senderId?: any;
      attachments?: FileSubDocument[];
    };
    const attachments = msgObj.attachments ?? [];
    const results: Array<{
      mediaId: string;
      messageId: string;
      attachmentIndex: number;
      file: FileSubDocument;
      sender: any;
      createdAt: Date;
    }> = [];

    attachments.forEach((file, index) => {
      if (!matchesMediaKind(file, kind)) return;
      const messageId = msgObj._id.toString();
      results.push({
        mediaId: `${messageId}:${index}:${file.url}`,
        messageId,
        attachmentIndex: index,
        file,
        sender: msgObj.senderId ?? null,
        createdAt: msgObj.createdAt,
      });
    });

    return results;
  });

  return {
    items,
    totalCount: countRows[0]?.total ?? 0,
    hasMore,
    nextCursor,
  };
}
