import assert from "node:assert/strict";
import test from "node:test";
import type { FileDetails } from "../types/file-details.ts";
import {
  formatFileSize,
  getAttachmentKind,
  getAttachmentPreviewLabel,
  getFileUrl,
  isImageAttachment,
} from "./attachment-utils.ts";

function makeFileDetails(
  overrides: Partial<FileDetails> = {}
): FileDetails {
  return {
    url: "/uploads/file.bin",
    key: "file.bin",
    type: "application/octet-stream",
    name: "file.bin",
    size: 128,
    createdAt: new Date(),
    ...overrides,
  };
}

test("getAttachmentKind and isImageAttachment classify MIME types and file extensions consistently", () => {
  assert.equal(getAttachmentKind("image/webp", "/x.bin"), "image");
  assert.equal(getAttachmentKind("video/mp4"), "video");
  assert.equal(getAttachmentKind("audio/mpeg"), "audio");
  assert.equal(getAttachmentKind(undefined, "/media/clip.avi"), "video");
  assert.equal(getAttachmentKind(undefined, "/media/song.aac"), "audio");
  assert.equal(getAttachmentKind(undefined, "/media/photo.avif"), "image");
  assert.equal(getAttachmentKind("application/pdf", "/docs/spec.pdf"), "file");

  assert.equal(isImageAttachment(undefined, "/media/photo.avif"), true);
  assert.equal(isImageAttachment("video/webm", "/media/clip.webm"), false);
});

test("formatFileSize formats bytes, KB, and MB cleanly", () => {
  assert.equal(formatFileSize(undefined), "");
  assert.equal(formatFileSize(0), "");
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(1536), "1.5 KB");
  assert.equal(formatFileSize(2 * 1024 * 1024), "2.0 MB");
});

test("getFileUrl delegates upload URL normalization", () => {
  assert.equal(getFileUrl(undefined), undefined);
  assert.equal(getFileUrl(null), undefined);
  assert.equal(getFileUrl("/uploads/a.png"), "/uploads/a.png");
  assert.equal(
    getFileUrl("https://cdn.example.com/uploads/a.png"),
    "https://cdn.example.com/uploads/a.png"
  );
});

test("getAttachmentPreviewLabel returns labels matching attachment kind", () => {
  assert.equal(getAttachmentPreviewLabel(null), "");
  assert.equal(getAttachmentPreviewLabel([]), "");
  assert.equal(
    getAttachmentPreviewLabel([
      makeFileDetails({ type: "image/png", url: "/uploads/img.png" }),
    ]),
    "📷 Photo"
  );
  assert.equal(
    getAttachmentPreviewLabel([
      makeFileDetails({ type: "", url: "/uploads/clip.avi" }),
    ]),
    "🎥 Video"
  );
  assert.equal(
    getAttachmentPreviewLabel([
      makeFileDetails({ type: "", url: "/uploads/voice.aac" }),
    ]),
    "🎵 Audio"
  );
  assert.equal(
    getAttachmentPreviewLabel([
      makeFileDetails({ type: "application/pdf", url: "/uploads/doc.pdf" }),
    ]),
    "📎 Attachment"
  );
});
