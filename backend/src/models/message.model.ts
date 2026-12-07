import mongoose, { Document, Schema } from "mongoose";
import { fileSchema, FileSubDocument } from "@/models/file.model";

export interface MessageDocument extends Document {
  conversationId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  text?: string;
  attachments?: FileSubDocument[];
  readBy: mongoose.Types.ObjectId[];
  replyTo?: mongoose.Types.ObjectId;
  isDeleted: boolean;
  isEdited?: boolean;
  isSystem?: boolean;
  reactions?: {
    userId: mongoose.Types.ObjectId;
    emoji: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<MessageDocument>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    text: {
      type: String,
      trim: true,
    },
    attachments: [fileSchema],
    readBy: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    replyTo: {
      type: Schema.Types.ObjectId,
      ref: "Message",
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    reactions: [
      {
        userId: {
          type: Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        emoji: {
          type: String,
          required: true,
        },
      },
    ],
  },
  { timestamps: true },
);

// Compound index for message pagination (excluding deleted) and unread aggregation
messageSchema.index({ conversationId: 1, isDeleted: 1, createdAt: -1 });
// Fast ownership lookup for per-user attachment SHA-256 deduplication
messageSchema.index(
  { senderId: 1, "attachments.hash": 1 },
  {
    partialFilterExpression: {
      isDeleted: false,
      "attachments.hash": { $exists: true },
    },
  },
);

export const Message = mongoose.model<MessageDocument>(
  "Message",
  messageSchema,
);
