import type { PublicUser, SendMessageInput } from "@/types/chat";

export type PendingUploadEntry = {
  conversationId: string;
  abortController: AbortController;
  input: SendMessageInput;
  sender: PublicUser;
};

const pendingUploads = new Map<string, PendingUploadEntry>();

export function setPendingUpload(
  localId: string,
  entry: PendingUploadEntry
): void {
  pendingUploads.set(localId, entry);
}

export function getPendingUpload(localId: string): PendingUploadEntry | undefined {
  return pendingUploads.get(localId);
}

export function deletePendingUpload(localId: string): void {
  pendingUploads.delete(localId);
}

export function clearPendingUploads(conversationId?: string): void {
  for (const [localId, entry] of pendingUploads.entries()) {
    if (!conversationId || entry.conversationId === conversationId) {
      entry.abortController.abort();
      pendingUploads.delete(localId);
    }
  }
}
