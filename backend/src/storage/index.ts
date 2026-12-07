import { LocalStorageService } from "./local-storage.service";
import type { UploadCategory } from "./storage.provider";

export {
  LocalStorageService,
  assertSafeFilename,
  computeFileSha256,
  isLocalStorageKey,
  isValidCategory,
  sanitizeOriginalName,
} from "./local-storage.service";
export {
  UPLOAD_CATEGORIES,
  type StorageProvider,
  type StoredFile,
  type UploadCategory,
} from "./storage.provider";
export {
  prepareAvatarUpdate,
  commitAvatarUpdate,
  rollbackAvatarUpdate,
  type PreparedAvatarUpdate,
} from "./avatar.helper";

export const storage = new LocalStorageService();

export function getFileStorageKey(file?: {
  key?: string | null;
  publicId?: string | null;
}): string | undefined {
  return file?.key ?? file?.publicId ?? undefined;
}

export function resolveAttachmentCategory(mimeType: string): UploadCategory {
  if (mimeType.startsWith("image/")) return "images";
  if (mimeType.startsWith("video/")) return "videos";
  return "attachments";
}
