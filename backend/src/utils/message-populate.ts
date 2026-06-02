import { Message } from "@/models/message.model";
import type { Types } from "mongoose";

export const PUBLIC_USER_FIELDS = "name email avatar username isOnline lastSeenAt";

export async function populateMessage(messageId: Types.ObjectId | string) {
  return Message.findById(messageId)
    .populate("senderId", PUBLIC_USER_FIELDS)
    .populate({
      path: "replyTo",
      populate: { path: "senderId", select: PUBLIC_USER_FIELDS },
    })
    .populate("reactions.userId", PUBLIC_USER_FIELDS);
}

export const MESSAGE_POPULATE = [
  { path: "senderId", select: PUBLIC_USER_FIELDS },
  {
    path: "replyTo",
    populate: { path: "senderId", select: PUBLIC_USER_FIELDS },
  },
  { path: "reactions.userId", select: PUBLIC_USER_FIELDS },
] as const;
