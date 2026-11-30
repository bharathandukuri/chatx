import mongoose from "mongoose";
import { Conversation, ConversationDocument } from "@/models/conversation.model";
import { FileSubDocument } from "@/models/file.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import { emitToConversation, SocketEvent } from "@/socket";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/app-error";
import {
  commitAvatarUpdate,
  getFileStorageKey,
  prepareAvatarUpdate,
  rollbackAvatarUpdate,
  storage,
} from "@/storage";

const PUBLIC_USER_FIELDS = "name email avatar username isOnline lastSeenAt";

export async function populateConversation(conversationId: string) {
  return Conversation.findById(conversationId)
    .populate("participants", PUBLIC_USER_FIELDS)
    .populate("admin", PUBLIC_USER_FIELDS)
    .populate({
      path: "lastMessage",
      populate: { path: "senderId", select: PUBLIC_USER_FIELDS },
    });
}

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

  if (!conversation) {
    // Check if otherUser blocks unknown users from messaging
    // Only users who already have some existing connection/history with me can DM the current user.
    if (otherUser.privacyAllowUnknown === false) {
      const shared = await Conversation.findOne({
        participants: { $all: [userId, otherUser._id] },
      });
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
  }

  const populatedConversation = await populateConversation(
    conversation._id.toString(),
  );

  return { conversation: populatedConversation };
}

export async function createGroup(
  userId: string,
  data: { name: string; participants: string[] },
) {
  const { name, participants } = data;

  const participantIds = Array.from(
    new Set(participants.filter((id) => id !== userId)),
  );

  const users = await User.find({ _id: { $in: participantIds } });

  if (users.length !== participantIds.length) {
    throw new NotFoundError("Some users not found", "USERS_NOT_FOUND");
  }

  const usersById = new Map(users.map((u) => [u._id.toString(), u]));
  const orderedUsers = participantIds
    .map((id) => usersById.get(id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  // Check if any participant blocks unknown users from adding them to groups
  for (const u of orderedUsers) {
    if (u.privacyAllowUnknown === false) {
      const shared = await Conversation.findOne({
        participants: { $all: [userId, u._id] },
      });
      if (!shared) {
        throw new BadRequestError(
          `User @${u.username || u.name} does not allow unknown contacts to add them to groups`,
          "USER_PRIVACY_RESTRICTED",
        );
      }
    }
  }

  const conversation = await Conversation.create({
    name,
    participants: [userId, ...orderedUsers.map((u) => u._id)],
    admin: [userId],
    isGroup: true,
  });

  const populatedConversation = await populateConversation(
    conversation._id.toString(),
  );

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
  } | null,
): Promise<void> {
  const conversation =
    existingConversation !== undefined
      ? existingConversation
      : await Conversation.findById(conversationId).select("groupAvatar");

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

  if (keysToDelete.length > 0) {
    await storage
      .deleteMany(keysToDelete)
      .catch((err) => console.error("Storage bulk delete failed:", err));
  }
}

/**
 * Remove a participant from a group conversation, cascade-deleting the group
 * if empty or promoting the longest-standing member if no admin remains.
 */
export async function removeUserFromGroupConversation(
  conversation: ConversationDocument,
  userId: string,
): Promise<
  | { deleted: true }
  | { conversation: Awaited<ReturnType<typeof populateConversation>> }
> {
  conversation.participants = conversation.participants.filter(
    (p) => p && p.toString() !== userId,
  );

  if (conversation.admin) {
    conversation.admin = conversation.admin.filter(
      (a) => a && a.toString() !== userId,
    );
  }

  if (conversation.archivedBy) {
    conversation.archivedBy = conversation.archivedBy.filter(
      (a) => a && a.toString() !== userId,
    );
  }

  const conversationId = conversation._id.toString();

  if (conversation.participants.length === 0) {
    await deleteConversationCascade(conversationId, conversation);
    return { deleted: true };
  }

  if ((conversation.admin?.length ?? 0) === 0) {
    if (!conversation.admin) {
      conversation.admin = [];
    }
    conversation.admin.push(conversation.participants[0]);
  }

  await conversation.save();

  const populated = await populateConversation(conversationId);
  if (populated) {
    emitToConversation(
      conversationId,
      SocketEvent.CONVERSATION_UPDATED,
      populated,
    );
  }

  return { conversation: populated };
}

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

export async function getMyConversations(userId: string) {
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

  return { archived, conversationId };
}

export async function archiveConversation(
  conversationId: string,
  userId: string,
) {
  return setConversationArchivedStatus(conversationId, userId, true);
}

export async function unarchiveConversation(
  conversationId: string,
  userId: string,
) {
  return setConversationArchivedStatus(conversationId, userId, false);
}

export async function leaveConversation(
  conversationId: string,
  userId: string,
) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  if (!conversation.isGroup) {
    throw new BadRequestError("Cannot leave direct message", "BAD_REQUEST");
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

  return removeUserFromGroupConversation(conversation, userId);
}

export async function addParticipant(
  conversationId: string,
  userId: string,
  participantId: string,
) {
  if (!participantId) {
    throw new BadRequestError("Participant ID is required", "VALIDATION_ERROR");
  }

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  if (!conversation.isGroup) {
    throw new BadRequestError("Not a group conversation", "BAD_REQUEST");
  }

  // Only admin can add participants
  if (!conversation.admin?.some((a) => a.toString() === userId)) {
    throw new ForbiddenError(
      "Only group admins can add participants",
      "UNAUTHORIZED",
    );
  }

  const targetUser = await User.findById(participantId);
  if (!targetUser) {
    throw new NotFoundError("User not found", "USER_NOT_FOUND");
  }
  if (targetUser.privacyAllowUnknown === false) {
    const shared = await Conversation.findOne({
      participants: { $all: [userId, targetUser._id] },
    });
    if (!shared) {
      throw new BadRequestError(
        `User @${targetUser.username || targetUser.name} does not allow unknown contacts to add them to groups`,
        "USER_PRIVACY_RESTRICTED",
      );
    }
  }

  // Add participant if not already present
  if (!conversation.participants.some((p) => p.toString() === participantId)) {
    conversation.participants.push(new mongoose.Types.ObjectId(participantId));
  }

  await conversation.save();

  const populated = await populateConversation(conversation._id.toString());
  if (populated) {
    emitToConversation(
      conversationId,
      SocketEvent.CONVERSATION_UPDATED,
      populated,
    );
  }

  return { conversation: populated };
}

export async function removeParticipant(
  conversationId: string,
  userId: string,
  participantId: string,
) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  if (!conversation.isGroup) {
    throw new BadRequestError("Not a group conversation", "BAD_REQUEST");
  }

  // Only admin can remove participants
  if (!conversation.admin?.some((a) => a.toString() === userId)) {
    throw new ForbiddenError(
      "Only group admins can remove participants",
      "UNAUTHORIZED",
    );
  }

  // Prevent removing self (they should leave instead)
  if (participantId === userId) {
    throw new BadRequestError("Use leave conversation instead", "BAD_REQUEST");
  }

  return removeUserFromGroupConversation(conversation, participantId);
}

export async function makeAdmin(
  conversationId: string,
  userId: string,
  participantId: string,
) {
  if (!participantId) {
    throw new BadRequestError("Participant ID is required", "VALIDATION_ERROR");
  }

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  if (!conversation.isGroup) {
    throw new BadRequestError("Not a group conversation", "BAD_REQUEST");
  }

  // Only admin can promote to admin
  if (!conversation.admin?.some((a) => a.toString() === userId)) {
    throw new ForbiddenError(
      "Only group admins can promote to admin",
      "UNAUTHORIZED",
    );
  }

  // Must be a participant
  if (!conversation.participants.some((p) => p.toString() === participantId)) {
    throw new BadRequestError(
      "User is not a participant in this conversation",
      "BAD_REQUEST",
    );
  }

  // Add to admin list
  if (!conversation.admin.some((a) => a.toString() === participantId)) {
    conversation.admin.push(new mongoose.Types.ObjectId(participantId));
  }

  await conversation.save();

  const populated = await populateConversation(conversation._id.toString());
  if (populated) {
    emitToConversation(
      conversationId,
      SocketEvent.CONVERSATION_UPDATED,
      populated,
    );
  }

  return { conversation: populated };
}

export async function editConversationDetails(
  conversationId: string,
  userId: string,
  data: { name?: string; description?: string; removeAvatar?: string },
  file?: Express.Multer.File,
) {
  const { name, description, removeAvatar } = data;

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  if (!conversation.isGroup) {
    throw new BadRequestError("Not a group conversation", "BAD_REQUEST");
  }

  // Only admin can edit group details
  if (!conversation.admin?.some((a) => a.toString() === userId)) {
    throw new ForbiddenError(
      "Only group admins can edit conversation details",
      "UNAUTHORIZED",
    );
  }

  const avatarUpdate = await prepareAvatarUpdate(
    conversation.groupAvatar,
    removeAvatar,
    file,
  );

  try {
    if (name !== undefined) conversation.name = name;
    if (description !== undefined) conversation.description = description;
    if (avatarUpdate.hasChange) conversation.groupAvatar = avatarUpdate.nextAvatar;

    await conversation.save();
  } catch (err) {
    await rollbackAvatarUpdate(avatarUpdate);
    throw err;
  }

  await commitAvatarUpdate(avatarUpdate);

  const populated = await populateConversation(conversation._id.toString());
  if (populated) {
    emitToConversation(
      conversationId,
      SocketEvent.CONVERSATION_UPDATED,
      populated,
    );
  }

  return { conversation: populated };
}
