import { Message } from "@/models/message.model";
import { emitToConversation, SocketEvent, SocketEventType } from "@/socket";
import { getFileStorageKey, storage } from "@/storage";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/app-error";
import { populateMessage } from "@/utils/message-populate";
import { assertParticipant } from "./message.service";

async function populateAndEmitMessageUpdate(
  messageId: string,
  conversationId: string,
  event: SocketEventType,
): Promise<{ message: any }> {
  const populated = await populateMessage(messageId);
  if (populated) {
    emitToConversation(conversationId, event, populated);
  }
  return { message: populated };
}

/** Updates message text for an existing non-deleted message owned by the caller and emits an edit event. */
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

  return populateAndEmitMessageUpdate(
    message._id.toString(),
    message.conversationId.toString(),
    SocketEvent.CHAT_MESSAGE_EDITED,
  );
}

/** Soft-deletes a message owned by the caller, cleans up stored attachments, and emits a deletion event. */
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

  return populateAndEmitMessageUpdate(
    message._id.toString(),
    message.conversationId.toString(),
    SocketEvent.CHAT_MESSAGE_DELETED,
  );
}

/** Toggles or updates a user's emoji reaction on a message in a conversation they belong to. */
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

  return populateAndEmitMessageUpdate(
    message._id.toString(),
    message.conversationId.toString(),
    SocketEvent.CHAT_MESSAGE_REACTED,
  );
}
