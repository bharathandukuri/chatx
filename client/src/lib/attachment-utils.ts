import { revokeBlobUrl } from "./blob-urls.ts";

export type AttachmentKind = "image" | "video" | "audio" | "file";

export function getAttachmentKind(
  mimeType?: string,
  url?: string
): AttachmentKind {
  if (mimeType?.startsWith("image/")) return "image";
  if (mimeType?.startsWith("video/")) return "video";
  if (mimeType?.startsWith("audio/")) return "audio";
  if (/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(url ?? "")) return "image";
  if (/\.(mp4|webm|mov|mkv)$/i.test(url ?? "")) return "video";
  if (/\.(mp3|wav|ogg|m4a)$/i.test(url ?? "")) return "audio";
  return "file";
}

export function formatFileSize(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type PendingAttachment = {
  id: string;
  file: File;
  previewUrl: string;
  kind: AttachmentKind;
};

export function buildPendingAttachment(file: File): PendingAttachment {
  const kind = getAttachmentKind(file.type, file.name);
  const previewUrl =
    kind === "image" || kind === "video" || kind === "audio"
      ? URL.createObjectURL(file)
      : "";

  return {
    id: crypto.randomUUID(),
    file,
    previewUrl,
    kind,
  };
}

export function revokePendingAttachments(items: PendingAttachment[]) {
  for (const item of items) {
    revokeBlobUrl(item.previewUrl);
  }
}
