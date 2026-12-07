import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  REPORT_REASON_MAX_LENGTH,
  REPORT_REASON_PRESETS,
  buildReportReason,
  toLightboxMediaItem,
} from "./detail-panel-utils.ts";

describe("detail-panel-utils", () => {
  it("validates preset and custom report reasons against shared length limits", () => {
    assert.ok(REPORT_REASON_PRESETS.includes("Spam or scam"));

    assert.deepEqual(buildReportReason("Spam or scam", ""), {
      valid: true,
      reason: "Spam or scam",
    });

    assert.deepEqual(
      buildReportReason("Harassment or abuse", "Repeated unwanted messages"),
      {
        valid: true,
        reason: "Harassment or abuse: Repeated unwanted messages",
      }
    );

    const shortOther = buildReportReason("Other", "hi");
    assert.equal(shortOther.valid, false);

    const longOther = buildReportReason(
      "Other",
      "x".repeat(REPORT_REASON_MAX_LENGTH + 1)
    );
    assert.equal(longOther.valid, false);
  });

  it("maps paginated shared media API items into lightbox items", () => {
    const imgItem = toLightboxMediaItem({
      mediaId: "m1:0:/uploads/photo.png",
      messageId: "m1",
      attachmentIndex: 0,
      file: { url: "/uploads/photo.png", type: "image/png", name: "photo.png", size: 2048 },
      sender: null,
      createdAt: "2026-12-01T10:00:00Z",
    });
    assert.equal(imgItem?.kind, "image");
    assert.match(imgItem?.url ?? "", /\/uploads\/photo\.png$/);
    assert.equal(imgItem?.name, "photo.png");

    const vidItem = toLightboxMediaItem({
      mediaId: "m2:0:https://cdn.example.com/clip.mp4",
      messageId: "m2",
      attachmentIndex: 0,
      file: { url: "https://cdn.example.com/clip.mp4", type: "video/mp4" },
      sender: null,
      createdAt: "2026-12-01T11:00:00Z",
    });
    assert.equal(vidItem?.kind, "video");
    assert.equal(vidItem?.name, "Video");
  });
});
