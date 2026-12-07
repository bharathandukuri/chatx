import { Document, Schema } from "mongoose";

export type FileSubDocument = Document & {
  url: string;
  key?: string;
  publicId?: string;
  hash?: string;
  type?: string;
  name?: string;
  size?: number;
  createdAt: Date;
};

export const fileSchema = new Schema<FileSubDocument>(
  {
    url: { type: String, required: true },
    key: { type: String },
    publicId: { type: String },
    hash: { type: String },
    type: { type: String },
    name: { type: String },
    size: { type: Number },
  },
  {
    _id: false,
    timestamps: { createdAt: true, updatedAt: false },
  },
);
