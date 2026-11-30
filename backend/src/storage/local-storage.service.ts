import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { env } from "@/config/env.config";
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

/**
 * Local disk implementation of StorageProvider backed by UPLOAD_DIR.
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
    const filename = `${crypto.randomUUID()}${ext}`;
    const key = `${category}/${filename}`;
    const destPath = this.resolveFilePath(category, filename);

    await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
    await moveFile(file.path, destPath);
    const stat = await fs.promises.stat(destPath);

    return {
      url: this.getPublicUrl(key),
      key,
      type: file.mimetype,
      name: sanitizeOriginalName(file.originalname),
      size: stat.size,
    };
  }

  async delete(key: string): Promise<void> {
    if (!isLocalStorageKey(key)) {
      return;
    }

    const [category, filename] = key.split("/");
    const targetPath = this.resolveFilePath(category, filename);

    try {
      await fs.promises.unlink(targetPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        return;
      }
      throw err;
    }
  }

  async deleteMany(keys: string[]): Promise<void> {
    const uniqueKeys = Array.from(new Set(keys.filter(Boolean)));
    if (uniqueKeys.length === 0) return;
    await Promise.all(uniqueKeys.map((key) => this.delete(key)));
  }
}
