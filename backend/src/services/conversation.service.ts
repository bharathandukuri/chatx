import mongoose from "mongoose";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import { emitToConversation, SocketEvent } from "@/socket";
import {
  BadRequestError,
  InternalServerError,
  NotFoundError,
} from "@/utils/app-error";
import { FileSubDocument } from "@/models/file.model";
import { deleteFile, uploadFile } from "@/utils/cloudinary";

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

  const participantIds = participants.filter((id) => id !== userId);

  const users = await User.find({ _id: { $in: participantIds } });

  if (users.length !== participantIds.length) {
    throw new NotFoundError("Some users not found", "USERS_NOT_FOUND");
  }

  // Check if any participant blocks unknown users from adding them to groups
  for (const u of users) {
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
    participants: [userId, ...users.map((u) => u._id)],
    admin: [userId],
    isGroup: true,
  });

  const populatedConversation = await populateConversation(
    conversation._id.toString(),
  );

  return { conversation: populatedConversation };
}

import { deleteMultipleFiles } from "@/utils/cloudinary";

export async function deleteConversation(
  userId: string,
  conversationId: string,
) {
  const conversation = await Conversation.findById(conversationId);

  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  // 1. Authorization Check
  const isParticipant = conversation.participants.some(
    (p) => p.toString() === userId,
  );
  if (!isParticipant) {
    throw new BadRequestError("Unauthorized", "UNAUTHORIZED");
  }

  if (conversation.isGroup) {
    const isAdmin = conversation.admin?.some((a) => a.toString() === userId);
    if (!isAdmin) {
      throw new BadRequestError(
        "Only admins can delete groups",
        "UNAUTHORIZED",
      );
    }
  }

  // 2. Collect all file Public IDs for Cloudinary cleanup
  const publicIdsToDelete: string[] = [];

  // Add group avatar if it exists
  if (conversation.groupAvatar?.publicId) {
    publicIdsToDelete.push(conversation.groupAvatar.publicId);
  }

  // Find all messages in this conversation that have attachments
  const messagesWithFiles = await Message.find({
    conversationId,
    "attachments.0": { $exists: true }, // Optimized check for non-empty arrays
  }).select("attachments");

  messagesWithFiles.forEach((msg) => {
    msg.attachments?.forEach((file) => {
      if (file.publicId) publicIdsToDelete.push(file.publicId);
    });
  });

  // 3. Perform Deletions
  // Delete files from Cloudinary in the background
  if (publicIdsToDelete.length > 0) {
    deleteMultipleFiles(publicIdsToDelete).catch((err) =>
      console.error("Cloudinary bulk delete failed:", err),
    );
  }

  // Delete all messages from DB
  await Message.deleteMany({ conversationId });

  // Delete the conversation itself
  await conversation.deleteOne();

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

  const conversationsWithUnread = await Promise.all(
    conversations.map(async (conv) => {
      const unreadCount = await Message.countDocuments({
        conversationId: conv._id,
        senderId: { $ne: userId },
        readBy: { $ne: userId },
      });
      return {
        ...conv.toObject(),
        unreadCount,
      };
    }),
  );

  return { conversations: conversationsWithUnread };
}

export async function archiveConversation(
  conversationId: string,
  userId: string,
) {
  const conversation = await Conversation.findByIdAndUpdate(
    conversationId,
    { $addToSet: { archivedBy: userId } },
    { new: true },
  )
    .populate("participants", PUBLIC_USER_FIELDS)
    .populate("admin", PUBLIC_USER_FIELDS)
    .populate({
      path: "lastMessage",
      populate: { path: "senderId", select: PUBLIC_USER_FIELDS },
    });

  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  return { conversation };
}

export async function unarchiveConversation(
  conversationId: string,
  userId: string,
) {
  const conversation = await Conversation.findByIdAndUpdate(
    conversationId,
    { $pull: { archivedBy: userId } },
    { new: true },
  )
    .populate("participants", PUBLIC_USER_FIELDS)
    .populate("admin", PUBLIC_USER_FIELDS)
    .populate({
      path: "lastMessage",
      populate: { path: "senderId", select: PUBLIC_USER_FIELDS },
    });

  if (!conversation) {
    throw new NotFoundError("Conversation not found", "CONVERSATION_NOT_FOUND");
  }

  return { conversation };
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

  const pIndex = conversation.participants.findIndex(
    (p) => p.toString() === userId,
  );
  if (pIndex === -1) {
    throw new BadRequestError(
      "You are not a participant in this conversation",
      "UNAUTHORIZED",
    );
  }

  // Remove user
  conversation.participants.splice(pIndex, 1);

  // Remove from admin list if they were an admin
  if (conversation.admin) {
    conversation.admin = conversation.admin.filter(
      (a) => a.toString() !== userId,
    );
  }

  if (conversation.participants.length === 0) {
    // Delete if empty
    await Conversation.findByIdAndDelete(conversationId);
    return { deleted: true };
  }

  // If they were the admin and no admins are left, assign a new one
  if (
    conversation.admin &&
    conversation.admin.length === 0 &&
    conversation.participants.length > 0
  ) {
    conversation.admin.push(conversation.participants[0]);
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
    throw new BadRequestError(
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
    throw new BadRequestError(
      "Only group admins can remove participants",
      "UNAUTHORIZED",
    );
  }

  // Prevent removing self (they should leave instead)
  if (participantId === userId) {
    throw new BadRequestError("Use leave conversation instead", "BAD_REQUEST");
  }

  // Remove participant
  conversation.participants = conversation.participants.filter(
    (p) => p.toString() !== participantId,
  );

  // Remove from admin if they were an admin
  if (conversation.admin) {
    conversation.admin = conversation.admin.filter(
      (a) => a.toString() !== participantId,
    );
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
    throw new BadRequestError(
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
    throw new BadRequestError(
      "Only group admins can edit conversation details",
      "UNAUTHORIZED",
    );
  }

  let groupAvatar: FileSubDocument | undefined = undefined;

  if (removeAvatar === "true") {
    if (conversation.groupAvatar?.publicId) {
      try {
        await deleteFile(conversation.groupAvatar.publicId);
      } catch (err) {
        console.warn("Failed to delete group avatar:", err);
      }
    }
    conversation.groupAvatar = undefined;
  } else if (file) {
    const fileUpload = await uploadFile(file);

    if (!fileUpload) {
      throw new InternalServerError(
        "Error uploading file",
        "FILE_UPLOAD_FAILED",
      );
    }

    if (conversation.groupAvatar?.publicId) {
      try {
        await deleteFile(conversation.groupAvatar.publicId);
      } catch (err) {
        console.warn("Old group avatar deletion failed:", err);
      }
    }

    groupAvatar = {
      url: fileUpload.secure_url,
      publicId: fileUpload.public_id,
    } as FileSubDocument;
  }

  if (name !== undefined) conversation.name = name;
  if (description !== undefined) conversation.description = description;
  if (groupAvatar !== undefined) conversation.groupAvatar = groupAvatar;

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
