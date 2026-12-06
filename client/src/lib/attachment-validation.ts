import {
  ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION,
  ATTACHMENT_MAX_FILES,
  DANGEROUS_OR_KNOWN_EXTENSIONS_LIST,
  DEFAULT_MAX_FILE_SIZE_MB,
} from "../../../shared/attachment-rules.mjs";

export { ATTACHMENT_MAX_FILES, ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION };

const rawEnvMaxMb = (
  import.meta as { env?: Record<string, string | undefined> }
).env?.VITE_MAX_FILE_SIZE_MB;

export const MAX_FILE_SIZE_MB =
  Number(rawEnvMaxMb) > 0 ? Number(rawEnvMaxMb) : DEFAULT_MAX_FILE_SIZE_MB;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const DANGEROUS_SEGMENT_SET = new Set<string>(
  DANGEROUS_OR_KNOWN_EXTENSIONS_LIST
);

export type ComposerAttachmentCategory = "media" | "audio" | "document";

export const ACCEPT_BY_COMPOSER_CATEGORY: Record<
  ComposerAttachmentCategory,
  string
> = {
  media: [
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".avif",
    ".mp4",
    ".mov",
    ".webm",
    ".mkv",
  ].join(","),
  audio: [".mp3", ".wav", ".ogg", ".m4a", ".aac", "audio/webm"].join(","),
  document: [
    ".pdf",
    ".zip",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    ".ppt",
    ".pptx",
    ".txt",
    ".csv",
  ].join(","),
};

export type AttachmentRejectionReason =
  | "too_large"
  | "type_not_allowed"
  | "too_many";

export type RejectedAttachment = {
  file: File;
  reason: AttachmentRejectionReason;
  message: string;
};

export type AttachmentBatchValidationResult = {
  accepted: File[];
  rejected: RejectedAttachment[];
};

function getNormalizedMime(mime: string): string {
  return mime.split(";")[0]?.trim().toLowerCase() ?? "";
}

function getValidatedExtension(fileName: string): string | null {
  const baseName = fileName.split(/[\\/]/).pop()?.trim() ?? "";
  if (!baseName) return null;

  const dotIdx = baseName.lastIndexOf(".");
  if (dotIdx <= 0) return null;

  const segments = baseName.toLowerCase().split(".").filter(Boolean);
  if (segments.length > 2) {
    const intermediate = segments.slice(1, -1);
    if (intermediate.some((seg) => DANGEROUS_SEGMENT_SET.has(seg))) {
      return null;
    }
  }

  return `.${segments[segments.length - 1]}`;
}

export function isAllowedAttachmentFile(file: Pick<File, "name" | "type">): boolean {
  const ext = getValidatedExtension(file.name);
  if (!ext) return false;

  const acceptedMimes =
    ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION[
      ext as keyof typeof ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION
    ];
  if (!acceptedMimes) return false;

  const normalizedMime = getNormalizedMime(file.type || "");
  if (!normalizedMime) {
    // Some desktop drops or synthetic OS files omit MIME; backend sniffs magic bytes by extension.
    return true;
  }

  return (acceptedMimes as readonly string[]).includes(normalizedMime);
}

/**
 * Validates a candidate batch against the backend-shared max file count,
 * size ceiling (`MAX_FILE_SIZE_MB`), and extension/MIME allowlist.
 * Keeps every valid file while reporting itemized rejection reasons cleanly.
 */
export function validateAttachmentBatch(
  candidates: readonly File[],
  existingCount = 0,
  options?: {
    maxFiles?: number;
    maxFileSizeBytes?: number;
    maxFileSizeMb?: number;
  }
): AttachmentBatchValidationResult {
  const maxFiles = options?.maxFiles ?? ATTACHMENT_MAX_FILES;
  const maxFileSizeMb = options?.maxFileSizeMb ?? MAX_FILE_SIZE_MB;
  const maxFileSizeBytes =
    options?.maxFileSizeBytes ?? maxFileSizeMb * 1024 * 1024;

  const accepted: File[] = [];
  const rejected: RejectedAttachment[] = [];

  for (const file of candidates) {
    if (!isAllowedAttachmentFile(file)) {
      rejected.push({
        file,
        reason: "type_not_allowed",
        message: `${file.name}: file type not allowed`,
      });
      continue;
    }

    if (file.size > maxFileSizeBytes) {
      rejected.push({
        file,
        reason: "too_large",
        message: `${file.name}: too large (max ${maxFileSizeMb} MB)`,
      });
      continue;
    }

    if (existingCount + accepted.length >= maxFiles) {
      rejected.push({
        file,
        reason: "too_many",
        message: `${file.name}: too many files (max ${maxFiles})`,
      });
      continue;
    }

    accepted.push(file);
  }

  return { accepted, rejected };
}

export function formatRejectedAttachmentsMessage(
  rejected: readonly RejectedAttachment[]
): string {
  if (rejected.length === 0) return "";
  const preview = rejected
    .slice(0, 3)
    .map((item) => item.message)
    .join(" · ");
  const extraCount = rejected.length - 3;
  return extraCount > 0 ? `${preview} · +${extraCount} more` : preview;
}
