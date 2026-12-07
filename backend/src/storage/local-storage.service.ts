import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { env } from "@/config/env.config";
import { FileBlob } from "@/models/media-blob.model";
import { BadRequestError, ERROR_CODES } from "@/utils/app-error";
import {
  StoredFile,
  StorageProvider,
  UPLOAD_CATEGORIES,
  UploadCategory,
} from "./storage.provider";

export function isValidCategory(category: string): category is UploadCategory {
  return (UPLOAD_CATEGORIES as readonly string[]).includes(category);
}

/**
 * Validates that a single filename segment cannot escape its directory.
 */
export function assertSafeFilename(filename: string): string {
  if (
    !filename ||
    filename === "." ||
    filename === ".." ||
    filename.startsWith(".") ||
    filename.includes("\0") ||
    filename.includes("/") ||
    filename.includes("\\") ||
    filename.includes("..") ||
    !/^[a-zA-Z0-9._-]+$/.test(filename)
  ) {
    throw new BadRequestError("Invalid file path", ERROR_CODES.VALIDATION_ERROR);
  }
  return filename;
}

/**
 * Returns true only for keys managed under local UPLOAD_DIR/<category>/<filename>.
 * Legacy Cloudinary publicIds (e.g. "chatx/uploads/abc") and external URLs return false.
 */
export function isLocalStorageKey(key?: string): key is string {
  if (!key || typeof key !== "string") return false;
  if (/^https?:\/\//i.test(key)) return false;

  const parts = key.split("/");
  if (parts.length !== 2) return false;

  const [category, filename] = parts;
  if (!isValidCategory(category)) return false;

  try {
    assertSafeFilename(filename);
    return true;
  } catch {
    return false;
  }
}

/**
 * Strips path segments, control characters, and unsafe characters for metadata display.
 * Never used to construct filesystem paths.
 */
export function sanitizeOriginalName(originalname: string): string {
  const base = path.posix.basename(originalname.replace(/\\/g, "/"));
  const cleaned = base
    .replace(/[\x00-\x1f\x7f]/g, "")
    .replace(/[\/\\<>:"|?*]+/g, "_")
    .trim()
    .replace(/^\.+/, "");

  if (!cleaned) return "file";
  if (cleaned.length <= 200) return cleaned;

  const ext = path.posix.extname(cleaned);
  const maxStemLen = Math.max(1, 200 - ext.length);
  return `${cleaned.slice(0, maxStemLen)}${ext}`;
}

function resolveSafeExtension(nameOrFilename: string): string {
  const ext = path.extname(nameOrFilename).toLowerCase();
  if (!/^\.[a-z0-9]{1,10}$/.test(ext)) {
    throw new BadRequestError(
      "Unsupported file extension",
      ERROR_CODES.VALIDATION_ERROR,
    );
  }
  return ext;
}

/** Computes a streaming SHA-256 hex digest without buffering the entire file in memory. */
export async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

async function moveFile(src: string, dest: string): Promise<void> {
  try {
    await fs.promises.rename(src, dest);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EXDEV") {
      await fs.promises.copyFile(src, dest);
      await fs.promises.unlink(src);
      return;
    }
    throw err;
  }
}

async function unlinkIfExists(targetPath: string): Promise<void> {
  try {
    await fs.promises.unlink(targetPath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return;
    }
    throw err;
  }
}

function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

/**
 * Local disk implementation of StorageProvider backed by UPLOAD_DIR with
 * SHA-256 content-addressed storage and MongoDB reference counting.
 */
export class LocalStorageService implements StorageProvider {
  private readonly rootDir: string;

  constructor(rootDir?: string) {
    this.rootDir = path.resolve(process.cwd(), rootDir ?? env.UPLOAD_DIR);
  }

  getRootDir(): string {
    return this.rootDir;
  }

  getTempDir(): string {
    return path.join(this.rootDir, ".tmp");
  }

  ensureDirectories(): void {
    fs.mkdirSync(this.getTempDir(), { recursive: true });
    for (const category of UPLOAD_CATEGORIES) {
      fs.mkdirSync(path.join(this.rootDir, category), { recursive: true });
    }
  }

  resolveFilePath(category: string, filename: string): string {
    if (!isValidCategory(category)) {
      throw new BadRequestError(
        "Invalid upload category",
        ERROR_CODES.VALIDATION_ERROR,
      );
    }
    const safeName = assertSafeFilename(filename);
    const categoryDir = path.resolve(this.rootDir, category);
    const resolved = path.resolve(categoryDir, safeName);

    if (
      !resolved.startsWith(categoryDir + path.sep) ||
      !resolved.startsWith(this.rootDir + path.sep)
    ) {
      throw new BadRequestError("Invalid file path", ERROR_CODES.VALIDATION_ERROR);
    }

    return resolved;
  }

  getPublicUrl(key: string): string {
    if (/^https?:\/\//i.test(key) || key.startsWith("/uploads/")) {
      return key;
    }
    return `/uploads/${key}`;
  }

  async fileExistsOnDisk(key: string, expectedSize?: number): Promise<boolean> {
    if (!isLocalStorageKey(key)) return false;
    const [category, filename] = key.split("/");
    const targetPath = this.resolveFilePath(category, filename);
    try {
      const stat = await fs.promises.stat(targetPath);
      if (!stat.isFile()) return false;
      if (expectedSize !== undefined && stat.size !== expectedSize) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  async save(
    file: Express.Multer.File,
    category: UploadCategory,
  ): Promise<StoredFile> {
    if (!isValidCategory(category)) {
      throw new BadRequestError(
        "Invalid upload category",
        ERROR_CODES.VALIDATION_ERROR,
      );
    }
    if (!file?.path) {
      throw new BadRequestError(
        "Uploaded file path is missing",
        ERROR_CODES.FILE_UPLOAD_FAILED,
      );
    }

    const ext = resolveSafeExtension(file.filename || file.originalname);
    const srcStat = await fs.promises.stat(file.path);
    const size = srcStat.size;
    const hash = await computeFileSha256(file.path);

    const filename = `${hash}${ext}`;
    const key = `${category}/${filename}`;
    const destPath = this.resolveFilePath(category, filename);

    const useRefCount = isDatabaseConnected();
    let incremented = false;

    if (useRefCount) {
      // Reserve reference before checking/moving disk file to eliminate delete races
      await FileBlob.findOneAndUpdate(
        { key },
        {
          $inc: { refCount: 1 },
          $setOnInsert: { key, hash, category, size },
        },
        { upsert: true, returnDocument: "after" },
      );
      incremented = true;
    }

    let deduplicated = false;
    try {
      const existingStat = await fs.promises.stat(destPath).catch(() => null);
      if (existingStat?.isFile() && existingStat.size === size) {
        await unlinkIfExists(file.path);
        deduplicated = true;
      } else {
        await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
        await moveFile(file.path, destPath);
      }
    } catch (err) {
      if (incremented) {
        await this.releaseKey(key, 1).catch(() => {});
      }
      throw err;
    }

    return {
      url: this.getPublicUrl(key),
      key,
      hash,
      type: file.mimetype,
      name: sanitizeOriginalName(file.originalname),
      size,
      deduplicated,
    };
  }

  /**
   * Reuses an existing content-addressed blob on disk without re-uploading bytes
   * and atomically increments its reference count.
   */
  async retainExistingBlob(params: {
    key: string;
    hash: string;
    type: string;
    name: string;
    size: number;
  }): Promise<StoredFile> {
    const { key, hash, type, name, size } = params;
    if (!isLocalStorageKey(key)) {
      throw new BadRequestError("Invalid storage key", ERROR_CODES.VALIDATION_ERROR);
    }

    const exists = await this.fileExistsOnDisk(key, size);
    if (!exists) {
      throw new BadRequestError(
        "Referenced file is no longer available",
        ERROR_CODES.FILE_UPLOAD_FAILED,
      );
    }

    const [category] = key.split("/") as [UploadCategory, string];
    if (isDatabaseConnected()) {
      await FileBlob.findOneAndUpdate(
        { key },
        {
          $inc: { refCount: 1 },
          $setOnInsert: { key, hash, category, size },
        },
        { upsert: true, returnDocument: "after" },
      );
    }

    return {
      url: this.getPublicUrl(key),
      key,
      hash,
      type,
      name: sanitizeOriginalName(name),
      size,
      deduplicated: true,
    };
  }

  private async releaseKey(key: string, count: number): Promise<void> {
    if (!isLocalStorageKey(key) || count <= 0) {
      return;
    }

    const [category, filename] = key.split("/");
    const targetPath = this.resolveFilePath(category, filename);

    if (!isDatabaseConnected()) {
      await unlinkIfExists(targetPath);
      return;
    }

    const updated = await FileBlob.findOneAndUpdate(
      { key },
      { $inc: { refCount: -count } },
      { returnDocument: "after" },
    );

    if (!updated) {
      // Legacy UUID or non-refcounted file: remove directly
      await unlinkIfExists(targetPath);
      return;
    }

    if (updated.refCount <= 0) {
      const removed = await FileBlob.findOneAndDelete({
        key,
        refCount: { $lte: 0 },
      });
      if (removed) {
        await unlinkIfExists(targetPath);
      }
    }
  }

  async delete(key: string): Promise<void> {
    await this.deleteMany([key]);
  }

  async deleteMany(keys: string[]): Promise<void> {
    const counts = new Map<string, number>();
    for (const key of keys) {
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    if (counts.size === 0) return;

    await Promise.all(
      Array.from(counts.entries()).map(([key, count]) =>
        this.releaseKey(key, count),
      ),
    );
  }
}
