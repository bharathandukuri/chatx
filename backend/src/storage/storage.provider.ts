export const UPLOAD_CATEGORIES = [
  "avatars",
  "images",
  "videos",
  "attachments",
] as const;

export type UploadCategory = (typeof UPLOAD_CATEGORIES)[number];

export interface StoredFile {
  url: string;
  key: string;
  hash?: string;
  type: string;
  name: string;
  size: number;
  deduplicated?: boolean;
}

export interface StorageProvider {
  save(file: Express.Multer.File, category: UploadCategory): Promise<StoredFile>;
  delete(key: string): Promise<void>;
  deleteMany(keys: string[]): Promise<void>;
  getPublicUrl(key: string): string;
}
