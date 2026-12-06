import type { ConversationMediaItem } from "@/api/methods/messages";
import { getAttachmentKind, getFileUrl } from "./attachment-utils.ts";
import type { LightboxMediaItem } from "./message-stream-utils.ts";
import {
  REPORT_REASON_MAX_LENGTH,
  REPORT_REASON_MIN_LENGTH,
} from "../../../shared/attachment-rules.mjs";

export { REPORT_REASON_MAX_LENGTH, REPORT_REASON_MIN_LENGTH };

export const REPORT_REASON_PRESETS = [
  "Spam or scam",
  "Harassment or abuse",
  "Inappropriate content",
  "Impersonation",
  "Other",
] as const;

export type ReportReasonPreset = (typeof REPORT_REASON_PRESETS)[number];

/**
 * Combines a selected preset category and optional free-text details into a
 * validated server report reason string.
 */
export function buildReportReason(
  preset: string,
  customDetails: string
): { valid: true; reason: string } | { valid: false; error: string } {
  const cleanPreset = preset.trim();
  const cleanDetails = customDetails.trim();

  if (!cleanPreset) {
    return { valid: false, error: "Please select a reason for reporting." };
  }

  if (cleanPreset === "Other") {
    if (cleanDetails.length < REPORT_REASON_MIN_LENGTH) {
      return {
        valid: false,
        error: `Please provide at least ${REPORT_REASON_MIN_LENGTH} characters describing the issue.`,
      };
    }
    if (cleanDetails.length > REPORT_REASON_MAX_LENGTH) {
      return {
        valid: false,
        error: `Report details cannot exceed ${REPORT_REASON_MAX_LENGTH} characters.`,
      };
    }
    return { valid: true, reason: cleanDetails };
  }

  const combined = cleanDetails ? `${cleanPreset}: ${cleanDetails}` : cleanPreset;
  if (combined.length > REPORT_REASON_MAX_LENGTH) {
    return {
      valid: false,
      error: `Report details cannot exceed ${REPORT_REASON_MAX_LENGTH} characters.`,
    };
  }

  return { valid: true, reason: combined };
}

/**
 * Maps a paginated conversation-media API record into a MediaLightbox item.
 */
export function toLightboxMediaItem(
  item: ConversationMediaItem
): LightboxMediaItem | null {
  const resolvedUrl = getFileUrl(item.file.url);
  if (!resolvedUrl) return null;
  const detectedKind = getAttachmentKind(item.file.type, item.file.url);
  const kind: "image" | "video" =
    detectedKind === "video" ? "video" : "image";

  return {
    id: item.mediaId,
    messageId: item.messageId,
    kind,
    url: resolvedUrl,
    name: item.file.name ?? (kind === "video" ? "Video" : "Image"),
    size: item.file.size,
  };
}
