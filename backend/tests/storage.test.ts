import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import app from "@/app";
import { errorHandler } from "@/middlewares/errorHandler";
import { uploadAttachments, uploadAvatar } from "@/middlewares/upload";
import { LocalStorageService, sanitizeOriginalName, storage } from "@/storage";

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde,
]);

const MP4_BYTES = Buffer.from([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
  0x00, 0x00, 0x02, 0x00, 0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32,
]);

const MP3_BYTES = Buffer.from([
  0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xff, 0xfb,
  0x90, 0x00, 0x00, 0x00, 0x00, 0x00,
]);

const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n");

const ZIP_BYTES = Buffer.from([
  0x50, 0x4b, 0x05, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
]);

const EXE_BYTES = Buffer.concat([
  Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]),
  Buffer.alloc(56, 0),
]);

function countFilesRecursive(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += countFilesRecursive(full);
    } else {
      total += 1;
    }
  }
  return total;
}

describe("LocalStorageService", () => {
  const tempRoots: string[] = [];

  function makeTempRoot() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chatx-storage-unit-"));
    tempRoots.push(dir);
    return dir;
  }

  afterEach(() => {
    while (tempRoots.length > 0) {
      fs.rmSync(tempRoots.pop()!, { recursive: true, force: true });
    }
  });

  it("creates upload directories on ensureDirectories()", () => {
    const root = makeTempRoot();
    const service = new LocalStorageService(root);
    service.ensureDirectories();

    for (const sub of ["avatars", "images", "videos", "attachments", ".tmp"]) {
      expect(fs.existsSync(path.join(root, sub))).toBe(true);
    }
  });

  it("saves files with content-addressed SHA-256 filenames and preserves sanitized metadata", async () => {
    const root = makeTempRoot();
    const service = new LocalStorageService(root);
    service.ensureDirectories();

    const tempSrc = path.join(service.getTempDir(), "upload-src.png");
    fs.writeFileSync(tempSrc, PNG_BYTES);

    const stored = await service.save(
      {
        path: tempSrc,
        filename: "upload-src.png",
        originalname: "../../evil/../photo?.png",
        mimetype: "image/png",
        size: PNG_BYTES.length,
      } as Express.Multer.File,
      "images",
    );

    expect(stored.key).toMatch(/^images\/[0-9a-f]{64}\.png$/);
    expect(stored.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.url).toBe(`/uploads/${stored.key}`);
    expect(stored.type).toBe("image/png");
    expect(stored.name).toBe("photo_.png");
    expect(stored.size).toBe(PNG_BYTES.length);
    expect(fs.existsSync(tempSrc)).toBe(false);

    const filename = stored.key.split("/")[1];
    expect(fs.existsSync(service.resolveFilePath("images", filename))).toBe(true);

    await service.delete(stored.key);
    expect(fs.existsSync(service.resolveFilePath("images", filename))).toBe(false);
  });

  it("ignores ENOENT and tolerates legacy Cloudinary keys/URLs on delete", async () => {
    const root = makeTempRoot();
    const service = new LocalStorageService(root);
    service.ensureDirectories();

    await expect(service.delete("images/non-existent.png")).resolves.toBeUndefined();
    await expect(service.delete("chatx/uploads/legacy-public-id")).resolves.toBeUndefined();
    await expect(
      service.delete("https://res.cloudinary.com/demo/image/upload/v1/sample.png"),
    ).resolves.toBeUndefined();
    await expect(service.delete("../../.env")).resolves.toBeUndefined();
  });

  it("rejects path traversal in resolveFilePath", () => {
    const root = makeTempRoot();
    const service = new LocalStorageService(root);

    expect(() => service.resolveFilePath("..", ".env")).toThrow();
    expect(() => service.resolveFilePath("images", "../.env")).toThrow();
    expect(() => service.resolveFilePath("images", "..")).toThrow();
    expect(() => service.resolveFilePath("images", ".hidden")).toThrow();
  });

  it("sanitizes original filenames", () => {
    expect(sanitizeOriginalName("C:\\fakepath\\..\\report:final?.pdf")).toBe(
      "report_final_.pdf",
    );
    expect(sanitizeOriginalName("...hidden")).toBe("hidden");
  });
});

describe("Upload middleware & /uploads serving", () => {
  const uploadApp = express();
  uploadApp.post("/test/avatar", uploadAvatar("avatar"), (req, res) => {
    res.status(200).json({
      file: req.file
        ? {
            originalname: req.file.originalname,
            mimetype: req.file.mimetype,
            size: req.file.size,
          }
        : null,
    });
  });
  uploadApp.post(
    "/test/attachments",
    uploadAttachments("attachments", 10),
    (req, res) => {
      const files = (req.files as Express.Multer.File[]) ?? [];
      res.status(200).json({
        files: files.map((f) => ({
          originalname: f.originalname,
          mimetype: f.mimetype,
          size: f.size,
        })),
      });
    },
  );
  uploadApp.use(errorHandler);

  afterEach(() => {
    const root = storage.getRootDir();
    if (fs.existsSync(root)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  afterAll(() => {
    const root = storage.getRootDir();
    if (fs.existsSync(root)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("accepts valid avatar (png) and cleans temp files after response", async () => {
    const res = await request(uploadApp)
      .post("/test/avatar")
      .attach("avatar", PNG_BYTES, { filename: "me.png", contentType: "image/png" });

    expect(res.status).toBe(200);
    expect(res.body.file.mimetype).toBe("image/png");
    expect(countFilesRecursive(storage.getTempDir())).toBe(0);
  });

  it("accepts valid image, video, audio, pdf, zip attachments", async () => {
    const res = await request(uploadApp)
      .post("/test/attachments")
      .attach("attachments", PNG_BYTES, { filename: "pic.png", contentType: "image/png" })
      .attach("attachments", MP4_BYTES, { filename: "clip.mp4", contentType: "video/mp4" })
      .attach("attachments", MP3_BYTES, { filename: "song.mp3", contentType: "audio/mpeg" })
      .attach("attachments", PDF_BYTES, { filename: "doc.pdf", contentType: "application/pdf" })
      .attach("attachments", ZIP_BYTES, { filename: "arch.zip", contentType: "application/zip" });

    expect(res.status).toBe(200);
    expect(res.body.files).toHaveLength(5);
    expect(res.body.files.map((f: { mimetype: string }) => f.mimetype)).toEqual([
      "image/png",
      "video/mp4",
      "audio/mpeg",
      "application/pdf",
      "application/zip",
    ]);
  });

  it("rejects .html, .svg, .exe, double extensions, and spoofed .exe -> .png with 0 leftover files", async () => {
    const htmlRes = await request(uploadApp)
      .post("/test/attachments")
      .attach("attachments", Buffer.from("<script>alert(1)</script>"), {
        filename: "xss.html",
        contentType: "text/html",
      });
    expect(htmlRes.status).toBe(400);
    expect(countFilesRecursive(storage.getRootDir())).toBe(0);

    const svgRes = await request(uploadApp)
      .post("/test/avatar")
      .attach("avatar", Buffer.from("<svg></svg>"), {
        filename: "icon.svg",
        contentType: "image/svg+xml",
      });
    expect(svgRes.status).toBe(400);
    expect(countFilesRecursive(storage.getRootDir())).toBe(0);

    const exeRes = await request(uploadApp)
      .post("/test/attachments")
      .attach("attachments", EXE_BYTES, {
        filename: "evil.exe",
        contentType: "application/x-msdownload",
      });
    expect(exeRes.status).toBe(400);
    expect(countFilesRecursive(storage.getRootDir())).toBe(0);

    const doubleExtRes = await request(uploadApp)
      .post("/test/attachments")
      .attach("attachments", PNG_BYTES, {
        filename: "payload.exe.png",
        contentType: "image/png",
      });
    expect(doubleExtRes.status).toBe(400);
    expect(countFilesRecursive(storage.getRootDir())).toBe(0);

    const spoofedRes = await request(uploadApp)
      .post("/test/attachments")
      .attach("attachments", PNG_BYTES, {
        filename: "good.png",
        contentType: "image/png",
      })
      .attach("attachments", EXE_BYTES, {
        filename: "disguised.png",
        contentType: "image/png",
      });
    expect(spoofedRes.status).toBe(400);
    expect(countFilesRecursive(storage.getRootDir())).toBe(0);
  });

  it("rejects oversized avatar (>5MB) and leaves no file on disk", async () => {
    const bigAvatar = Buffer.concat([PNG_BYTES, Buffer.alloc(6 * 1024 * 1024, 1)]);
    const res = await request(uploadApp)
      .post("/test/avatar")
      .attach("avatar", bigAvatar, {
        filename: "big.png",
        contentType: "image/png",
      });

    expect(res.status).toBe(400);
    expect(countFilesRecursive(storage.getRootDir())).toBe(0);
  });

  it("serves files with hardened headers, attachment disposition for docs, inline for audio/video, and Range support", async () => {
    storage.ensureDirectories();
    const videoSrc = path.join(storage.getTempDir(), "vid.mp4");
    const pdfSrc = path.join(storage.getTempDir(), "doc.pdf");
    const mp3Src = path.join(storage.getTempDir(), "aud.mp3");
    fs.writeFileSync(videoSrc, MP4_BYTES);
    fs.writeFileSync(pdfSrc, PDF_BYTES);
    fs.writeFileSync(mp3Src, MP3_BYTES);

    const savedVideo = await storage.save(
      { path: videoSrc, filename: "vid.mp4", originalname: "vid.mp4", mimetype: "video/mp4", size: MP4_BYTES.length } as Express.Multer.File,
      "videos",
    );
    const savedPdf = await storage.save(
      { path: pdfSrc, filename: "doc.pdf", originalname: "doc.pdf", mimetype: "application/pdf", size: PDF_BYTES.length } as Express.Multer.File,
      "attachments",
    );
    const savedMp3 = await storage.save(
      { path: mp3Src, filename: "aud.mp3", originalname: "aud.mp3", mimetype: "audio/mpeg", size: MP3_BYTES.length } as Express.Multer.File,
      "attachments",
    );

    const pdfRes = await request(app).get(savedPdf.url);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(pdfRes.headers["content-security-policy"]).toBe(
      "default-src 'none'; sandbox",
    );
    expect(pdfRes.headers["content-disposition"]).toBe("attachment");
    expect(pdfRes.headers["cache-control"]).toBe(
      "public, max-age=31536000, immutable",
    );

    const mp3Res = await request(app).get(savedMp3.url);
    expect(mp3Res.status).toBe(200);
    expect(mp3Res.headers["content-disposition"]).toBe("inline");

    const rangeRes = await request(app)
      .get(savedVideo.url)
      .set("Range", "bytes=0-7")
      .buffer(true);
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers["content-range"]).toBe(
      `bytes 0-7/${MP4_BYTES.length}`,
    );
    expect(rangeRes.headers["content-disposition"]).toBe("inline");
    expect(rangeRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(Buffer.compare(rangeRes.body as Buffer, MP4_BYTES.subarray(0, 8))).toBe(
      0,
    );
  });

  it("blocks path traversal on /uploads with 4xx", async () => {
    const dotdotRes = await request(app).get("/uploads/../../.env");
    expect(dotdotRes.status).toBeGreaterThanOrEqual(400);
    expect(dotdotRes.status).toBeLessThan(500);

    const encodedRes = await request(app).get("/uploads/images/%2e%2e/.env");
    expect(encodedRes.status).toBeGreaterThanOrEqual(400);
    expect(encodedRes.status).toBeLessThan(500);

    const singleEncodedRes = await request(app).get("/uploads/images/%2e%2e");
    expect(singleEncodedRes.status).toBeGreaterThanOrEqual(400);
    expect(singleEncodedRes.status).toBeLessThan(500);

    const invalidCatRes = await request(app).get("/uploads/scripts/evil.js");
    expect(invalidCatRes.status).toBeGreaterThanOrEqual(400);
    expect(invalidCatRes.status).toBeLessThan(500);
  });
});
