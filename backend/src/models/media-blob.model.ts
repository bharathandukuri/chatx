import mongoose, { Document, Schema } from "mongoose";
import { UPLOAD_CATEGORIES, type UploadCategory } from "@/storage/storage.provider";

export interface FileBlobDocument extends Document {
  key: string;
  hash: string;
  category: UploadCategory;
  size: number;
  refCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const fileBlobSchema = new Schema<FileBlobDocument>(
  {
    key: { type: String, required: true, unique: true },
    hash: { type: String, required: true, index: true },
    category: {
      type: String,
      required: true,
      enum: UPLOAD_CATEGORIES,
    },
    size: { type: Number, required: true, min: 0 },
    refCount: { type: Number, required: true, default: 1, min: 0 },
  },
  { timestamps: true },
);

export const FileBlob = mongoose.model<FileBlobDocument>(
  "FileBlob",
  fileBlobSchema,
);
