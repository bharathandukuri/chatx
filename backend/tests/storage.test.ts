import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { LocalStorageService, sanitizeOriginalName } from "@/storage";

describe("LocalStorageService", () => {
  const tempRoots: string[] = [];

  function makeTempRoot() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chatx-storage-unit-"));
    tempRoots.push(dir);
    return dir;
  }

  afterEach(() => {
    while (tempRoots.length > 0) {
      const dir = tempRoots.pop()!;
      fs.rmSync(dir, { recursive: true, force: true });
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

  it("saves files with UUID filenames and preserves sanitized metadata", async () => {
    const root = makeTempRoot();
    const service = new LocalStorageService(root);
    service.ensureDirectories();

    const tempSrc = path.join(service.getTempDir(), "upload-src.png");
    fs.writeFileSync(tempSrc, Buffer.from("fake-png-bytes"));

    const stored = await service.save(
      {
        path: tempSrc,
        filename: "upload-src.png",
        originalname: "../../evil/../photo?.png",
        mimetype: "image/png",
        size: 14,
      } as Express.Multer.File,
      "images",
    );

    expect(stored.key).toMatch(/^images\/[0-9a-f-]{36}\.png$/);
    expect(stored.url).toBe(`/uploads/${stored.key}`);
    expect(stored.type).toBe("image/png");
    expect(stored.name).toBe("photo_.png");
    expect(stored.size).toBe(14);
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
