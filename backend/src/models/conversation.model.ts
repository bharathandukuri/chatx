import mongoose, { Document, Schema } from "mongoose";
import { fileSchema, FileSubDocument } from "@/models/file.model";
import { getFileStorageKey, storage } from "@/storage";

export interface ReadCursorSubdocument {
  userId: mongoose.Types.ObjectId;
  lastReadMessageId: mongoose.Types.ObjectId;
  lastReadAt: Date;
}

export interface ConversationDocument extends Document {
  participants: mongoose.Types.ObjectId[];
  isGroup: boolean;
  name?: string;
  description?: string;
  groupAvatar?: FileSubDocument;
  admin?: mongoose.Types.ObjectId[];
  lastMessage?: mongoose.Types.ObjectId;
  readCursors?: ReadCursorSubdocument[];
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
    readCursors: [
      {
        userId: {
          type: Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        lastReadMessageId: {
          type: Schema.Types.ObjectId,
          ref: "Message",
          required: true,
        },
        lastReadAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true },
);

export const Conversation = mongoose.model<ConversationDocument>(
  "Conversation",
  conversationSchema,
);

conversationSchema.pre(
  "deleteOne",
  { document: true, query: false },
  async function (this: ConversationDocument) {
    try {
      const conversationId = this._id;

      const Message = mongoose.model("Message");

      const messagesWithFiles = await Message.find({
        conversationId,
        "attachments.0": { $exists: true },
      }).select("attachments");

      const keysToDelete: string[] = [];

      messagesWithFiles.forEach((msg: any) => {
        msg.attachments?.forEach((file: any) => {
          const key = getFileStorageKey(file);
          if (key) keysToDelete.push(key);
        });
      });

      const groupAvatarKey = getFileStorageKey(this.groupAvatar);
      if (groupAvatarKey) {
        keysToDelete.push(groupAvatarKey);
      }

      if (keysToDelete.length > 0) {
        storage.deleteMany(keysToDelete).catch((err) =>
          console.error("Storage Cleanup Error:", err),
        );
      }

      await Message.deleteMany({ conversationId });
    } catch (error: any) {
      console.error("Error occurred while deleting conversation:", error);
    }
  },
);
