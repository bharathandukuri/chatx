import mongoose, { Document, Schema } from "mongoose";
import { fileSchema, FileSubDocument } from "@/models/file.model";

export interface ConversationDocument extends Document {
  participants: mongoose.Types.ObjectId[];
  isGroup: boolean;
  name?: string;
  description?: string;
  groupAvatar?: FileSubDocument;
  admin?: mongoose.Types.ObjectId[];
  lastMessage?: mongoose.Types.ObjectId;
  archivedBy?: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<ConversationDocument>(
  {
    participants: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],
    archivedBy: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    isGroup: {
      type: Boolean,
      default: false,
    },
    name: {
      type: String,
      trim: true,
      required: function (this: ConversationDocument) {
        return this.isGroup;
      },
    },
    description: {
      type: String,
      trim: true,
    },
    groupAvatar: fileSchema,
    admin: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],
    lastMessage: {
      type: Schema.Types.ObjectId,
      ref: "Message",
    },
  },
  { timestamps: true },
);

conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index({ isGroup: 1, participants: 1 });

export const Conversation = mongoose.model<ConversationDocument>(
  "Conversation",
  conversationSchema,
);
