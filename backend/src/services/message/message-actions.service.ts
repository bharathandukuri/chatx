import mongoose from "mongoose";
import { Message } from "@/models/message.model";
import { invalidateConversationActivity } from "@/services/cache.service";
import { emitToConversation, SocketEvent, SocketEventType } from "@/socket";
import { getFileStorageKey, storage } from "@/storage";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/app-error";
import { isSingleValidEmoji } from "@/utils/emoji-validation";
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

  await assertParticipant(message.conversationId.toString(), userId);

  if (message.isDeleted) {
    throw new BadRequestError("Cannot edit a deleted message", "BAD_REQUEST");
  }

  message.text = text;
  message.isEdited = true;
  await message.save();
  await invalidateConversationActivity(message.conversationId.toString());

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

  await assertParticipant(message.conversationId.toString(), userId);

  const keys = (message.attachments ?? [])
    .map((a) => getFileStorageKey(a))
    .filter(Boolean) as string[];

  message.isDeleted = true;
  message.text = "";
  message.attachments = [];
  await message.save();
  await invalidateConversationActivity(message.conversationId.toString());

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

/**
 * Atomically toggles or replaces a user's single emoji reaction on a non-deleted,
 * non-system message in a conversation they belong to, and emits the full
 * populated reactions list.
 */
export async function reactToMessage(
  messageId: string,
  userId: string,
  emoji: string,
): Promise<{ message: any }> {
  if (!isSingleValidEmoji(emoji)) {
    throw new BadRequestError(
      "Reaction must be a single valid emoji",
      "VALIDATION_ERROR",
    );
  }

  const meta = await Message.findById(messageId)
    .select("conversationId isDeleted isSystem")
    .lean();
  if (!meta) {
    throw new NotFoundError("Message not found", "MESSAGE_NOT_FOUND");
  }

  await assertParticipant(meta.conversationId.toString(), userId);

  if (meta.isDeleted) {
    throw new BadRequestError("Cannot react to a deleted message", "BAD_REQUEST");
  }
  if (meta.isSystem) {
    throw new BadRequestError("Cannot react to a system message", "BAD_REQUEST");
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const updated = await Message.findOneAndUpdate(
    {
      _id: messageId,
      isDeleted: { $ne: true },
      isSystem: { $ne: true },
    },
    [
      {
        $set: {
          reactions: {
            $let: {
              vars: {
                safeReactions: { $ifNull: ["$reactions", []] },
              },
              in: {
                $let: {
                  vars: {
                    hasSameEmoji: {
                      $gt: [
                        {
                          $size: {
                            $filter: {
                              input: "$$safeReactions",
                              as: "r",
                              cond: {
                                $and: [
                                  { $eq: ["$$r.userId", userObjectId] },
                                  { $eq: ["$$r.emoji", emoji] },
                                ],
                              },
                            },
                          },
                        },
                        0,
                      ],
                    },
                    withoutUser: {
                      $filter: {
                        input: "$$safeReactions",
                        as: "r",
                        cond: { $ne: ["$$r.userId", userObjectId] },
                      },
                    },
                  },
                  in: {
                    $cond: {
                      if: "$$hasSameEmoji",
                      then: "$$withoutUser",
                      else: {
                        $concatArrays: [
                          "$$withoutUser",
                          [{ userId: userObjectId, emoji }],
                        ],
                      },
                    },
                  },
                },
              },
            },
          },
          updatedAt: "$$NOW",
        },
      },
    ],
    {
      returnDocument: "after",
      updatePipeline: true,
    },
  );

  if (!updated) {
    throw new BadRequestError(
      "Cannot react to a deleted or system message",
      "BAD_REQUEST",
    );
  }

  await invalidateConversationActivity(updated.conversationId.toString());

  return populateAndEmitMessageUpdate(
    updated._id.toString(),
    updated.conversationId.toString(),
    SocketEvent.CHAT_MESSAGE_REACTED,
  );
}
