import mongoose from "mongoose";
import { Conversation } from "@/models/conversation.model";
import { FileSubDocument } from "@/models/file.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import {
  CACHE_TTL,
  cacheKeys,
  getOrSetCache,
  invalidateConversationMembership,
  invalidateConversationsForUsers,
} from "@/services/cache.service";
import {
  emitToUser,
  joinUsersToConversationRoom,
  SocketEvent,
  vacateConversationRoom,
} from "@/socket";
import { storage, getFileStorageKey } from "@/storage";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/app-error";
import { PUBLIC_USER_FIELDS } from "@/utils/message-populate";
import { hasSharedConversation } from "@/utils/shared-conversation";

/** Loads a conversation with populated participants, group admins, and lastMessage sender. */
export async function populateConversation(conversationId: string) {
  return Conversation.findById(conversationId)
    .populate("participants", PUBLIC_USER_FIELDS)
    .populate("admin", PUBLIC_USER_FIELDS)
    .populate({
      path: "lastMessage",
      populate: { path: "senderId", select: PUBLIC_USER_FIELDS },
    });
}

/** Finds an existing direct message conversation between two users or creates one after block/privacy checks. */
export async function createOrGetDm(userId: string, participantId: string) {
  if (participantId === userId) {
    throw new BadRequestError("Cannot message yourself", "VALIDATION_ERROR");
  }

  const otherUser = await User.findById(participantId);
  if (!otherUser) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }

  // const currentUser = await User.findById(userId);
  // if (currentUser?.blockedUsers.some((id) => id.toString() === participantId)) {
  //   throw new BadRequestError("You have blocked this user. Unblock them to message them.", "USER_BLOCKED");
  // }

  if (otherUser.blockedUsers.some((id) => id.toString() === userId)) {
    throw new BadRequestError("This user has blocked you.", "USER_BLOCKED");
  }

  let conversation = await Conversation.findOne({
    isGroup: false,
    participants: { $all: [userId, otherUser._id] },
    $expr: { $eq: [{ $size: "$participants" }, 2] },
  });

  let isNew = false;
  if (!conversation) {
    // Check if otherUser blocks unknown users from messaging
    // Only users who already have some existing connection/history with me can DM the current user.
    if (otherUser.privacyAllowUnknown === false) {
      const shared = await hasSharedConversation(userId, otherUser._id);
      if (!shared) {
        throw new BadRequestError(
          "This user does not accept direct messages from unknown contacts",
          "USER_PRIVACY_RESTRICTED",
        );
      }
    }

    conversation = await Conversation.create({
      participants: [userId, otherUser._id],
      isGroup: false,
    });
    isNew = true;
  }

  const conversationId = conversation._id.toString();
  const populatedConversation = await populateConversation(conversationId);

  const participantIds = [userId, otherUser._id.toString()];
  joinUsersToConversationRoom(participantIds, conversationId);

  if (isNew && populatedConversation) {
    await invalidateConversationMembership(conversationId, participantIds);
    for (const pid of participantIds) {
      emitToUser(pid, SocketEvent.CONVERSATION_CREATED, populatedConversation);
    }
  }

  return { conversation: populatedConversation };
}

/**
 * Delete a conversation along with all of its messages and stored files
 * (group avatar and message attachments).
 */
export async function deleteConversationCascade(
  conversationId: string,
  existingConversation?: {
    _id?: unknown;
    groupAvatar?: FileSubDocument | null;
    participants?: unknown[];
  } | null,
): Promise<void> {
  const conversation =
    existingConversation !== undefined
      ? existingConversation
      : await Conversation.findById(conversationId).select(
          "groupAvatar participants",
        );

  const participantIds = (conversation?.participants ?? [])
    .map((p) => (p == null ? "" : String(p)))
    .filter(Boolean);

  const keysToDelete: string[] = [];

  const groupAvatarKey = getFileStorageKey(
    conversation?.groupAvatar ?? undefined,
  );
  if (groupAvatarKey) {
    keysToDelete.push(groupAvatarKey);
  }

  const messagesWithFiles = await Message.find({
    conversationId,
    "attachments.0": { $exists: true },
  }).select("attachments");

  for (const msg of messagesWithFiles) {
    msg.attachments?.forEach((file) => {
      const key = getFileStorageKey(file);
      if (key) keysToDelete.push(key);
    });
  }

  await Message.deleteMany({ conversationId });
  await Conversation.deleteOne({ _id: conversationId });

  await invalidateConversationMembership(conversationId, participantIds);

  vacateConversationRoom(conversationId);
  for (const pid of participantIds) {
    emitToUser(pid, SocketEvent.CONVERSATION_REMOVED, { conversationId });
  }

  if (keysToDelete.length > 0) {
    await storage
      .deleteMany(keysToDelete)
      .catch((err) => console.error("Storage bulk delete failed:", err));
  }
}

/** Deletes a DM (any participant) or group (admins only) together with all messages and files. */
export async function deleteConversation(
  userId: string,
  conversationId: string,
) {
  const conversation = await Conversation.findById(conversationId);

  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === userId,
  );
  if (!isParticipant) {
    throw new ForbiddenError("Unauthorized", "UNAUTHORIZED");
  }

  if (conversation.isGroup) {
    const isAdmin = conversation.admin?.some((a) => a.toString() === userId);
    if (!isAdmin) {
      throw new ForbiddenError(
        "Only admins can delete groups",
        "UNAUTHORIZED",
      );
    }
  }

  await deleteConversationCascade(conversationId, conversation);

  return { success: true, conversationId };
}

/** Lists the user's conversations sorted by recent activity with aggregated unread message counts. */
export async function getMyConversations(userId: string) {
  const { value } = await getOrSetCache(
    cacheKeys.conversationsList(userId),
    CACHE_TTL.CONVERSATIONS_LIST_SECONDS,
    async () => {
      const conversations = await Conversation.find({
        participants: userId,
      })
        .populate("participants", PUBLIC_USER_FIELDS)
        .populate("admin", PUBLIC_USER_FIELDS)
        .populate({
          path: "lastMessage",
          populate: { path: "senderId", select: PUBLIC_USER_FIELDS },
        })
        .sort({ updatedAt: -1 });

      if (conversations.length === 0) {
        return { conversations: [] };
      }

      const userObjectId = new mongoose.Types.ObjectId(userId);
      const unreadCounts = await Message.aggregate<{
        _id: mongoose.Types.ObjectId;
        count: number;
      }>([
        {
          $match: {
            conversationId: { $in: conversations.map((conv) => conv._id) },
            isDeleted: false,
            senderId: { $ne: userObjectId },
            readBy: { $ne: userObjectId },
          },
        },
        {
          $group: {
            _id: "$conversationId",
            count: { $sum: 1 },
          },
        },
      ]);

      const unreadByConversationId = new Map(
        unreadCounts.map((entry) => [entry._id.toString(), entry.count]),
      );

      const conversationsWithUnread = conversations.map((conv) => ({
        ...conv.toObject(),
        unreadCount: unreadByConversationId.get(conv._id.toString()) ?? 0,
      }));

      return { conversations: conversationsWithUnread };
    },
  );
  return value;
}

async function setConversationArchivedStatus(
  conversationId: string,
  userId: string,
  archived: boolean,
): Promise<{ archived: boolean; conversationId: string }> {
  const conversation = await Conversation.findById(conversationId).select(
    "participants",
  );

  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === userId,
  );
  if (!isParticipant) {
    throw new ForbiddenError(
      "You are not a participant in this conversation",
      "UNAUTHORIZED",
    );
  }

  await Conversation.updateOne(
    { _id: conversationId },
    archived
      ? { $addToSet: { archivedBy: userId } }
      : { $pull: { archivedBy: userId } },
  );
  await invalidateConversationsForUsers([userId]);

  return { archived, conversationId };
}

/** Archives a conversation for the requesting participant. */
export async function archiveConversation(
  conversationId: string,
  userId: string,
) {
  return setConversationArchivedStatus(conversationId, userId, true);
}

/** Unarchives a conversation for the requesting participant. */
export async function unarchiveConversation(
  conversationId: string,
  userId: string,
) {
  return setConversationArchivedStatus(conversationId, userId, false);
}
