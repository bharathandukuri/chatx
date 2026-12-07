import mongoose from "mongoose";
import { ATTACHMENT_MAX_FILES } from "@/config/attachment-rules";
import { Conversation } from "@/models/conversation.model";
import { FileSubDocument } from "@/models/file.model";
import { Message } from "@/models/message.model";
import {
  CACHE_TTL,
  EPOCH_KEYS,
  cacheKeys,
  getEpoch,
  getOrSetCache,
  invalidateConversationActivity,
} from "@/services/cache.service";
import { emitToUser, SocketEvent } from "@/socket";
import {
  isLocalStorageKey,
  resolveAttachmentCategory,
  sanitizeOriginalName,
  storage,
} from "@/storage";
import {
  BadRequestError,
  ERROR_CODES,
  ForbiddenError,
  NotFoundError,
} from "@/utils/app-error";
import { encodeMessageCursor, parseMessageCursor } from "@/utils/message-cursor";
import { MESSAGE_POPULATE, populateMessage } from "@/utils/message-populate";

export interface CheckAttachmentCandidate {
  hash: string;
  size: number;
  name: string;
  type: string;
}

export interface ReusableAttachmentInput {
  key: string;
  hash: string;
  name: string;
  type: string;
  size: number;
}

/**
 * Checks whether any candidate file hashes were already uploaded cleanly by this user
 * so the client can skip re-transferring duplicate bytes over the network.
 */
export async function checkReusableAttachments(
  userId: string,
  candidates: CheckAttachmentCandidate[],
) {
  const uniqueHashes = Array.from(new Set(candidates.map((c) => c.hash)));
  if (uniqueHashes.length === 0) {
    return { matches: [] };
  }

  const priorMessages = await Message.find({
    senderId: userId,
    isDeleted: false,
    "attachments.hash": { $in: uniqueHashes },
  })
    .select("attachments")
    .lean();

  const candidatesByHash = new Map<string, FileSubDocument[]>();
  for (const msg of priorMessages) {
    for (const att of msg.attachments ?? []) {
      if (!att.hash) continue;
      const list = candidatesByHash.get(att.hash) ?? [];
      list.push(att);
      candidatesByHash.set(att.hash, list);
    }
  }

  const matches = await Promise.all(
    candidates.map(async (item, index) => {
      const expectedCategory = resolveAttachmentCategory(item.type);
      const owned = candidatesByHash.get(item.hash) ?? [];
      for (const att of owned) {
        if (
          !att.key ||
          !isLocalStorageKey(att.key) ||
          att.size !== item.size ||
          !att.key.startsWith(`${expectedCategory}/${item.hash}`)
        ) {
          continue;
        }
        const onDisk = await storage.fileExistsOnDisk(att.key, item.size);
        if (!onDisk) continue;

        return {
          index,
          reusable: true as const,
          key: att.key,
          url: storage.getPublicUrl(att.key),
          hash: item.hash,
          type: att.type || item.type,
          name: sanitizeOriginalName(item.name),
          size: item.size,
        };
      }
      return { index, reusable: false as const };
    }),
  );

  return { matches };
}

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
  reusedAttachments?: ReusableAttachmentInput[];
  localId?: string;
}): Promise<any> {
  const {
    conversationId,
    userId,
    text,
    replyTo,
    files = [],
    reusedAttachments = [],
    localId,
  } = params;

  const totalAttachmentCount = files.length + reusedAttachments.length;
  if (!text && totalAttachmentCount === 0) {
    throw new BadRequestError(
      "Message must have text or attachments",
      "VALIDATION_ERROR",
    );
  }
  if (totalAttachmentCount > ATTACHMENT_MAX_FILES) {
    throw new BadRequestError(
      `Cannot attach more than ${ATTACHMENT_MAX_FILES} files per message`,
      ERROR_CODES.VALIDATION_ERROR,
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

    if (totalAttachmentCount > 0) {
      attachments = [];

      emitToUser(userId, SocketEvent.CHAT_UPLOAD_PROGRESS, {
        localId,
        progress: 90,
        phase: "processing",
      });

      for (let i = 0; i < reusedAttachments.length; i++) {
        const candidate = reusedAttachments[i];
        const expectedCategory = resolveAttachmentCategory(candidate.type);
        if (!candidate.key.startsWith(`${expectedCategory}/${candidate.hash}`)) {
          throw new BadRequestError(
            "Invalid reusable attachment category or key",
            ERROR_CODES.VALIDATION_ERROR,
          );
        }

        const owned = await Message.exists({
          senderId: userId,
          isDeleted: false,
          attachments: {
            $elemMatch: {
              key: candidate.key,
              hash: candidate.hash,
              size: candidate.size,
            },
          },
        });
        if (!owned) {
          throw new BadRequestError(
            "Referenced attachment could not be reused",
            ERROR_CODES.VALIDATION_ERROR,
          );
        }

        const retained = await storage.retainExistingBlob(candidate);
        savedKeys.push(retained.key);
        attachments.push(retained as unknown as FileSubDocument);
      }

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const category = resolveAttachmentCategory(file.mimetype);
        const stored = await storage.save(file, category);
        savedKeys.push(stored.key);

        attachments.push(stored as unknown as FileSubDocument);

        const stepProgress = Math.round(
          90 + ((reusedAttachments.length + i + 1) / totalAttachmentCount) * 9,
        );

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

    await invalidateConversationActivity(
      conversationId,
      conversation.participants.map((p) => p.toString()),
    );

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

async function ensureConversationParticipant(
  conversationId: string,
  userId: string,
): Promise<string[]> {
  const { value: participantIds } = await getOrSetCache(
    cacheKeys.conversationParticipants(conversationId),
    CACHE_TTL.CONVERSATION_PARTICIPANTS_SECONDS,
    async () => {
      const conv = await Conversation.findById(conversationId)
        .select("participants")
        .lean();
      if (!conv) {
        throw new NotFoundError(
          "Conversation not found",
          "CONVERSATION_NOT_FOUND",
        );
      }
      return (conv.participants ?? []).map((p) => String(p));
    },
  );

  if (!participantIds.includes(userId)) {
    throw new ForbiddenError(
      "You are not a participant in this conversation",
      "UNAUTHORIZED",
    );
  }
  return participantIds;
}

/** Fetches paginated non-deleted messages for a conversation while filtering read receipts per privacy preferences. */
export async function getMessages(
  conversationId: string,
  userId: string,
  cursor?: string,
  limit: number = 50,
): Promise<{ messages: any[]; nextCursor: string | null }> {
  const participantIds = await ensureConversationParticipant(
    conversationId,
    userId,
  );

  if (cursor && !parseMessageCursor(cursor)) {
    throw new BadRequestError("Invalid pagination cursor", "VALIDATION_ERROR");
  }

  const epoch = await getEpoch(EPOCH_KEYS.convActivity(conversationId));
  const { value } = await getOrSetCache(
    cacheKeys.conversationMessages(conversationId, epoch, cursor, limit),
    CACHE_TTL.CONVERSATION_MESSAGES_SECONDS,
    async () => {
      const query: Record<string, unknown> = {
        conversationId,
        isDeleted: false,
      };

      if (cursor) {
        const parsed = parseMessageCursor(cursor)!;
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
          ? encodeMessageCursor(
              oldestMessage.createdAt,
              oldestMessage._id.toString(),
            )
          : null;

      const { User } = await import("@/models/user.model");
      const participants = await User.find(
        { _id: { $in: participantIds } },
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
          replyObj.readBy = filterVisibleReadBy(
            replyObj.readBy,
            readReceiptsMap,
          );
        }

        return msgObj;
      });

      return { messages: filteredMessages.reverse(), nextCursor };
    },
  );
  return value;
}

/** Marks unread messages from other senders in a conversation as read by the user and notifies participants. */
export async function markMessagesRead(
  conversationId: string,
  userId: string,
): Promise<{ modifiedCount: number }> {
  const conversation = await assertParticipant(conversationId, userId);

  const result = await Message.updateMany(
    {
      conversationId,
      senderId: { $ne: userId },
      readBy: { $ne: userId },
    },
    { $addToSet: { readBy: userId } },
  );

  if (result.modifiedCount > 0) {
    await invalidateConversationActivity(
      conversationId,
      conversation.participants.map((p) => p.toString()),
    );

    const { User } = await import("@/models/user.model");
    const reader = await User.findById(userId).select("privacyReadReceipts");
    const readerHasReceipts = reader?.privacyReadReceipts !== false;

    if (readerHasReceipts) {
      const participants = await User.find(
        { _id: { $in: conversation.participants || [] } },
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

  await ensureConversationParticipant(conversationId, userId);

  if (cursor && !parseMessageCursor(cursor)) {
    throw new BadRequestError("Invalid pagination cursor", "VALIDATION_ERROR");
  }

  const epoch = await getEpoch(EPOCH_KEYS.convActivity(conversationId));
  const { value } = await getOrSetCache(
    cacheKeys.conversationMedia(conversationId, epoch, kind, cursor, limit),
    CACHE_TTL.CONVERSATION_MEDIA_SECONDS,
    async () => {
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
        conversationId: new mongoose.Types.ObjectId(conversationId),
        isDeleted: { $ne: true },
      };

      const pagedQuery: Record<string, any> = {
        ...baseMatch,
        attachments: { $elemMatch: elemMatchFilter },
      };

      if (cursor) {
        const parsed = parseMessageCursor(cursor)!;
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
          ? encodeMessageCursor(
              oldestMessage.createdAt,
              oldestMessage._id.toString(),
            )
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
    },
  );
  return value;
}
