import type { FileDetails } from "@/types/file-details";
import type { PublicUser } from "@/types/user";

export interface Message {
  _id: string;
  conversationId: string;
  senderId: string;
  text?: string;
  attachments?: FileDetails[];
  readBy: string[];
  replyTo?: string;
  isDeleted: boolean;
  isEdited?: boolean;
  reactions?: MessageReaction[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageReaction {
  userId: PublicUser | null;
  emoji: string;
}

export interface PopulatedMessage extends Omit<
  Message,
  "senderId" | "replyTo"
> {
  _id: string;
  senderId: PublicUser | null;
  replyTo?: PopulatedMessage;
  localId: string;
}

export type MessageStatus = "sending" | "sent" | "error";

export interface MessageWithStatus extends PopulatedMessage {
  _id: string;
  localId: string;
  status: MessageStatus;
  cancel?: () => void;
  retry?: () => void;
  progress?: number;
}

export type SendMessageInput = {
  text?: string;
  replyTo?: string;
  files?: File[];
  replyPreview?: PopulatedMessage;
};
