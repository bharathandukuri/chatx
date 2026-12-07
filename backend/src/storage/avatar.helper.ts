import { FileSubDocument } from "@/models/file.model";
import { getFileStorageKey, storage } from "./index";

export interface PreparedAvatarUpdate {
  hasChange: boolean;
  nextAvatar: FileSubDocument | undefined;
  newKey?: string;
  previousKey?: string;
}

/**
 * Stages an avatar addition/replacement/removal before saving the owning document.
 */
export async function prepareAvatarUpdate(
  currentAvatar: FileSubDocument | undefined,
  removeAvatar: string | undefined,
  file: Express.Multer.File | undefined,
): Promise<PreparedAvatarUpdate> {
  const previousKey = getFileStorageKey(currentAvatar);

  if (removeAvatar === "true") {
    return {
      hasChange: true,
      nextAvatar: undefined,
      previousKey,
    };
  }

  if (file) {
    const stored = await storage.save(file, "avatars");
    return {
      hasChange: true,
      nextAvatar: stored as unknown as FileSubDocument,
      newKey: stored.key,
      previousKey,
    };
  }

  return {
    hasChange: false,
    nextAvatar: currentAvatar,
  };
}

/**
 * Deletes the superseded avatar after document save succeeds.
 */
export async function commitAvatarUpdate(
  prepared: PreparedAvatarUpdate,
): Promise<void> {
  if (prepared.previousKey) {
    await storage
      .delete(prepared.previousKey)
      .catch((err) => console.warn("Old avatar deletion failed:", err));
  }
}

/**
 * Cleans up a newly saved avatar if saving the owning document fails.
 */
export async function rollbackAvatarUpdate(
  prepared: PreparedAvatarUpdate,
): Promise<void> {
  if (prepared.newKey) {
    await storage
      .delete(prepared.newKey)
      .catch((err) => console.warn("Avatar rollback cleanup failed:", err));
  }
}
