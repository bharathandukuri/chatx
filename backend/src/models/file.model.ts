import { Document, Schema } from "mongoose";

export type FileSubDocument = Document & {
  url: string;
  publicId: string;
  type?: string;
  name?: string;
  size?: number;
  createdAt: Date;
};

export const fileSchema = new Schema<FileSubDocument>(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    type: { type: String },
    name: { type: String },
    size: { type: Number },
  },
  {
    _id: false,
    timestamps: { createdAt: true, updatedAt: false },
  },
);
