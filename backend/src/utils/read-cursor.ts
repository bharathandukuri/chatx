import mongoose from "mongoose";
import { Conversation, ConversationDocument } from "@/models/conversation.model";
import { Message } from "@/models/message.model";

export type ReadCursorEntry = {
  userId: mongoose.Types.ObjectId;
  lastReadMessageId: mongoose.Types.ObjectId;
  lastReadAt: Date;
};

export async function updateReadCursor(
  conversation: ConversationDocument,
  userId: string,
  messageId: string,
): Promise<ReadCursorEntry | null> {
  const message = await Message.findOne({
    _id: messageId,
    conversationId: conversation._id,
  });

  if (!message) return null;

  const userOid = new mongoose.Types.ObjectId(userId);
  const cursors = conversation.readCursors ?? [];
  const existingIdx = cursors.findIndex(
    (c) => c.userId.toString() === userId,
  );

  if (existingIdx >= 0) {
    const existing = cursors[existingIdx];
    const existingMsg = await Message.findById(existing.lastReadMessageId);
    if (
      existingMsg &&
      existingMsg.createdAt.getTime() >= message.createdAt.getTime()
    ) {
      return existing;
    }
    cursors[existingIdx] = {
      userId: userOid,
      lastReadMessageId: message._id,
      lastReadAt: new Date(),
    };
  } else {
    cursors.push({
      userId: userOid,
      lastReadMessageId: message._id,
      lastReadAt: new Date(),
    });
  }

  conversation.readCursors = cursors;
  await conversation.save();

  return cursors.find((c) => c.userId.toString() === userId) ?? null;
}

export async function getLatestIncomingMessageId(
  conversationId: string,
  userId: string,
) {
  const latest = await Message.findOne({
    conversationId,
    senderId: { $ne: userId },
    isDeleted: false,
  })
    .sort({ createdAt: -1 })
    .select("_id");

  return latest?._id.toString() ?? null;
}
