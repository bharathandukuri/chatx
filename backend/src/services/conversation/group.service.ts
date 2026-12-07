import mongoose from "mongoose";
import { Conversation, ConversationDocument } from "@/models/conversation.model";
import { User } from "@/models/user.model";
import {
  invalidateConversationActivity,
  invalidateConversationMembership,
} from "@/services/cache.service";
import {
  emitToConversation,
  emitToUser,
  joinUsersToConversationRoom,
  leaveUsersFromConversationRoom,
  SocketEvent,
} from "@/socket";
import {
  commitAvatarUpdate,
  prepareAvatarUpdate,
  rollbackAvatarUpdate,
} from "@/storage";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/app-error";
import { hasSharedConversation } from "@/utils/shared-conversation";
import {
  deleteConversationCascade,
  populateConversation,
} from "./conversation.service";

async function populateAndEmitGroupUpdate(conversationId: string) {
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

/** Creates a new group conversation with the creator as admin after validating members and privacy rules. */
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
      const shared = await hasSharedConversation(userId, u._id);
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

  const conversationId = conversation._id.toString();
  const populatedConversation = await populateConversation(conversationId);

  const memberIds = [userId, ...orderedUsers.map((u) => u._id.toString())];
  await invalidateConversationMembership(conversationId, memberIds);
  joinUsersToConversationRoom(memberIds, conversationId);

  if (populatedConversation) {
    for (const memberId of memberIds) {
      emitToUser(
        memberId,
        SocketEvent.CONVERSATION_CREATED,
        populatedConversation,
      );
    }
  }

  return { conversation: populatedConversation };
}

/**
 * Remove a participant from a group conversation, cascade-deleting the group
 * if empty or promoting the longest-standing member if no admin remains.
 */
export async function removeUserFromGroupConversation(
  conversation: ConversationDocument,
  userId: string,
  options?: { emitUpdatedToRemovedUser?: boolean },
): Promise<
  | { deleted: true }
  | { conversation: Awaited<ReturnType<typeof populateConversation>> }
> {
  const wasParticipant = conversation.participants.some(
    (p) => p && p.toString() === userId,
  );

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

  if (wasParticipant) {
    leaveUsersFromConversationRoom([userId], conversationId);
  }

  if (conversation.participants.length === 0) {
    if (wasParticipant) {
      emitToUser(userId, SocketEvent.CONVERSATION_REMOVED, { conversationId });
    }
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

  await invalidateConversationMembership(conversationId, [
    userId,
    ...conversation.participants.map((p) => (p ? p.toString() : "")),
  ]);

  const result = await populateAndEmitGroupUpdate(conversationId);

  if (wasParticipant) {
    if (options?.emitUpdatedToRemovedUser && result.conversation) {
      emitToUser(userId, SocketEvent.CONVERSATION_UPDATED, result.conversation);
    }
    emitToUser(userId, SocketEvent.CONVERSATION_REMOVED, { conversationId });
  }

  return result;
}

/** Removes the requesting member from a group conversation and transfers admin or deletes the group if needed. */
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

/** Adds a new participant to a group conversation (admin-only), enforcing unknown-contact privacy settings. */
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
    const shared = await hasSharedConversation(userId, targetUser._id);
    if (!shared) {
      throw new BadRequestError(
        `User @${targetUser.username || targetUser.name} does not allow unknown contacts to add them to groups`,
        "USER_PRIVACY_RESTRICTED",
      );
    }
  }

  const wasAlreadyParticipant = conversation.participants.some(
    (p) => p.toString() === participantId,
  );

  if (!wasAlreadyParticipant) {
    conversation.participants.push(new mongoose.Types.ObjectId(participantId));
    await conversation.save();
    await invalidateConversationMembership(
      conversationId,
      conversation.participants.map((p) => p.toString()),
    );
  }

  joinUsersToConversationRoom([participantId], conversationId);

  const populated = await populateConversation(conversationId);
  if (populated && !wasAlreadyParticipant) {
    emitToUser(participantId, SocketEvent.CONVERSATION_CREATED, populated);
    emitToConversation(
      conversationId,
      SocketEvent.CONVERSATION_UPDATED,
      populated,
      participantId,
    );
  }

  return { conversation: populated };
}

/** Removes a participant from a group conversation (admin-only). */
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

  return removeUserFromGroupConversation(conversation, participantId, {
    emitUpdatedToRemovedUser: true,
  });
}

/** Promotes an existing group participant to admin (admin-only). */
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
  await invalidateConversationActivity(
    conversationId,
    conversation.participants.map((p) => p.toString()),
  );

  return populateAndEmitGroupUpdate(conversationId);
}

/** Updates a group's name, description, and optional avatar image (admin-only). */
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
  await invalidateConversationActivity(
    conversationId,
    conversation.participants.map((p) => p.toString()),
  );

  return populateAndEmitGroupUpdate(conversationId);
}
