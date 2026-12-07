import mongoose from "mongoose";
import { Conversation } from "@/models/conversation.model";

/**
 * Return unique user IDs of participants who share at least one conversation
 * with `userId` (excluding `userId` itself and any null entries).
 */
export async function getSharedConversationUserIds(
  userId: string,
): Promise<string[]> {
  const conversations = await Conversation.find(
    { participants: userId },
    { participants: 1 },
  );

  const knownUserIds = new Set<string>();
  for (const conversation of conversations) {
    for (const participant of conversation.participants ?? []) {
      const participantId = participant?.toString();
      if (participantId && participantId !== userId) {
        knownUserIds.add(participantId);
      }
    }
  }

  return Array.from(knownUserIds);
}

/**
 * Return true when `userAId` and `userBId` share at least one conversation.
 */
export async function hasSharedConversation(
  userAId: string,
  userBId: mongoose.Types.ObjectId | string,
): Promise<boolean> {
  const shared = await Conversation.exists({
    participants: { $all: [userAId, userBId] },
  });
  return Boolean(shared);
}
