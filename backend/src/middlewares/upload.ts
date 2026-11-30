import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextFunction, Request, Response } from "express";
import { fileTypeFromFile } from "file-type";
import multer, { FileFilterCallback } from "multer";
import { env } from "@/config/env.config";
import { storage } from "@/storage";
import { BadRequestError, ERROR_CODES } from "@/utils/app-error";

interface UploadRule {
  acceptedClientMimes: readonly string[];
  canonicalMime: string | ((clientMime: string) => string);
  expectedSniffedMimes?: readonly string[];
  textCheck?: boolean;
}

const AVATAR_RULES: Record<string, UploadRule> = {
  ".jpg": {
    acceptedClientMimes: ["image/jpeg", "image/jpg"],
    canonicalMime: "image/jpeg",
    expectedSniffedMimes: ["image/jpeg"],
  },
  ".jpeg": {
    acceptedClientMimes: ["image/jpeg", "image/jpg"],
    canonicalMime: "image/jpeg",
    expectedSniffedMimes: ["image/jpeg"],
  },
  ".png": {
    acceptedClientMimes: ["image/png"],
    canonicalMime: "image/png",
    expectedSniffedMimes: ["image/png"],
  },
  ".webp": {
    acceptedClientMimes: ["image/webp"],
    canonicalMime: "image/webp",
    expectedSniffedMimes: ["image/webp"],
  },
};

const ATTACHMENT_RULES: Record<string, UploadRule> = {
  ...AVATAR_RULES,
  ".gif": {
    acceptedClientMimes: ["image/gif"],
    canonicalMime: "image/gif",
    expectedSniffedMimes: ["image/gif"],
  },
  ".avif": {
    acceptedClientMimes: ["image/avif"],
    canonicalMime: "image/avif",
    expectedSniffedMimes: ["image/avif"],
  },
  ".mp4": {
    acceptedClientMimes: ["video/mp4"],
    canonicalMime: "video/mp4",
    expectedSniffedMimes: ["video/mp4"],
  },
  ".mov": {
    acceptedClientMimes: ["video/quicktime"],
    canonicalMime: "video/quicktime",
    expectedSniffedMimes: ["video/quicktime"],
  },
  ".webm": {
    acceptedClientMimes: ["video/webm", "audio/webm"],
    canonicalMime: (clientMime) =>
      clientMime.toLowerCase().startsWith("audio/") ? "audio/webm" : "video/webm",
    expectedSniffedMimes: ["video/webm", "audio/webm"],
  },
  ".mkv": {
    acceptedClientMimes: [
      "video/x-matroska",
      "video/matroska",
      "application/octet-stream",
    ],
    canonicalMime: "video/x-matroska",
    expectedSniffedMimes: ["video/x-matroska", "video/matroska"],
  },
  ".mp3": {
    acceptedClientMimes: ["audio/mpeg", "audio/mp3"],
    canonicalMime: "audio/mpeg",
    expectedSniffedMimes: ["audio/mpeg"],
  },
  ".wav": {
    acceptedClientMimes: [
      "audio/wav",
      "audio/x-wav",
      "audio/wave",
      "audio/vnd.wave",
    ],
    canonicalMime: "audio/wav",
    expectedSniffedMimes: ["audio/vnd.wave", "audio/wav", "audio/x-wav"],
  },
  ".ogg": {
    acceptedClientMimes: ["audio/ogg", "application/ogg"],
    canonicalMime: "audio/ogg",
    expectedSniffedMimes: ["audio/ogg", "application/ogg", "video/ogg"],
  },
  ".m4a": {
    acceptedClientMimes: ["audio/mp4", "audio/x-m4a", "audio/m4a"],
    canonicalMime: "audio/mp4",
    expectedSniffedMimes: ["audio/mp4", "audio/x-m4a", "video/mp4"],
  },
  ".aac": {
    acceptedClientMimes: ["audio/aac", "audio/x-aac"],
    canonicalMime: "audio/aac",
    expectedSniffedMimes: ["audio/aac", "audio/x-aac", "audio/x-hx-aac-adts"],
  },
  ".pdf": {
    acceptedClientMimes: ["application/pdf"],
    canonicalMime: "application/pdf",
    expectedSniffedMimes: ["application/pdf"],
  },
  ".zip": {
    acceptedClientMimes: [
      "application/zip",
      "application/x-zip-compressed",
      "multipart/x-zip",
      "application/octet-stream",
    ],
    canonicalMime: "application/zip",
    expectedSniffedMimes: ["application/zip"],
  },
  ".docx": {
    acceptedClientMimes: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/zip",
    ],
    canonicalMime:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    expectedSniffedMimes: [
      "application/zip",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  },
  ".xlsx": {
    acceptedClientMimes: [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/zip",
    ],
    canonicalMime:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    expectedSniffedMimes: [
      "application/zip",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ],
  },
  ".pptx": {
    acceptedClientMimes: [
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/zip",
    ],
    canonicalMime:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    expectedSniffedMimes: [
      "application/zip",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ],
  },
  ".doc": {
    acceptedClientMimes: ["application/msword"],
    canonicalMime: "application/msword",
    expectedSniffedMimes: ["application/x-cfb", "application/msword"],
  },
  ".xls": {
    acceptedClientMimes: ["application/vnd.ms-excel"],
    canonicalMime: "application/vnd.ms-excel",
    expectedSniffedMimes: ["application/x-cfb", "application/vnd.ms-excel"],
  },
  ".ppt": {
    acceptedClientMimes: ["application/vnd.ms-powerpoint"],
    canonicalMime: "application/vnd.ms-powerpoint",
    expectedSniffedMimes: ["application/x-cfb", "application/vnd.ms-powerpoint"],
  },
  ".txt": {
    acceptedClientMimes: ["text/plain"],
    canonicalMime: "text/plain",
    textCheck: true,
  },
  ".csv": {
    acceptedClientMimes: ["text/csv", "application/csv", "text/plain"],
    canonicalMime: "text/csv",
    textCheck: true,
  },
};

const DANGEROUS_OR_KNOWN_EXTENSIONS = new Set([
  "exe",
  "dll",
  "bat",
  "cmd",
  "com",
  "msi",
  "scr",
  "pif",
  "vbs",
  "vbe",
  "js",
  "mjs",
  "cjs",
  "jsx",
  "ts",
  "tsx",
  "wsf",
  "wsh",
  "ps1",
  "sh",
  "bash",
  "zsh",
  "php",
  "phtml",
  "py",
  "rb",
  "pl",
  "cgi",
  "jsp",
  "asp",
  "aspx",
  "htm",
  "html",
  "xhtml",
  "svg",
  "svgz",
  "xml",
  "swf",
  "jar",
  "apk",
  "dmg",
  "iso",
  "app",
  "lnk",
  "tar",
  "gz",
  "bz2",
  "7z",
  "rar",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "avif",
  "mp4",
  "mov",
  "webm",
  "mkv",
  "mp3",
  "wav",
  "ogg",
  "m4a",
  "aac",
  "pdf",
  "zip",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "txt",
  "csv",
]);

interface UploadTrackedRequest extends Request {
  uploadedTempPaths?: string[];
}

function getValidatedRule(
  originalname: string,
  mimetype: string,
  rules: Record<string, UploadRule>,
): { ext: string; rule: UploadRule } | { error: string } {
  if (!originalname || originalname.includes("\0")) {
    return { error: "Invalid file name" };
  }

  const base = path.posix.basename(originalname.replace(/\\/g, "/"));
  const segments = base.toLowerCase().split(".");
  if (segments.length < 2) {
    return { error: "File must have a valid extension" };
  }

  // Reject hidden double-extension attacks such as malware.exe.png or xss.html.jpg.
  const intermediateSegments = segments.slice(1, -1);
  if (intermediateSegments.some((seg) => DANGEROUS_OR_KNOWN_EXTENSIONS.has(seg))) {
    return { error: "Files with double extensions are not allowed" };
  }

  const ext = `.${segments[segments.length - 1]}`;
  const rule = rules[ext];
  if (!rule) {
    return { error: `File type '${ext}' is not allowed` };
  }

  const normalizedMime = mimetype.toLowerCase().split(";")[0].trim();
  if (!rule.acceptedClientMimes.includes(normalizedMime)) {
    return {
      error: `MIME type '${normalizedMime}' does not match extension '${ext}'`,
    };
  }

  return { ext, rule };
}

async function unlinkSafe(filePath: string): Promise<void> {
  try {
    await fs.promises.unlink(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("Temp upload cleanup warning:", err);
    }
  }
}

export async function cleanupUploadedTempFiles(req: Request): Promise<void> {
  const tracked = (req as UploadTrackedRequest).uploadedTempPaths;
  if (!tracked || tracked.length === 0) return;
  const paths = tracked.splice(0, tracked.length);
  await Promise.all(paths.map((p) => unlinkSafe(p)));
}

async function verifyTextContent(filePath: string): Promise<void> {
  const handle = await fs.promises.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(8192);
    const { bytesRead } = await handle.read(buffer, 0, 8192, 0);
    const slice = buffer.subarray(0, bytesRead);
    if (slice.includes(0)) {
      throw new BadRequestError(
        "File content does not match text format",
        ERROR_CODES.VALIDATION_ERROR,
      );
    }
    const textPrefix = slice.toString("utf8").toLowerCase();
    if (/<!doctype\s+html|<html\b|<script\b|<svg\b/.test(textPrefix)) {
      throw new BadRequestError(
        "HTML and SVG content are not allowed",
        ERROR_CODES.VALIDATION_ERROR,
      );
    }
  } finally {
    await handle.close();
  }
}

async function verifyUploadedFilesContent(
  files: Express.Multer.File[],
  rules: Record<string, UploadRule>,
): Promise<void> {
  for (const file of files) {
    const ext = path.extname(file.filename || file.originalname).toLowerCase();
    const rule = rules[ext];
    if (!rule) {
      throw new BadRequestError(
        `File type '${ext}' is not allowed`,
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    const detected = await fileTypeFromFile(file.path);

    if (rule.textCheck) {
      if (detected) {
        throw new BadRequestError(
          `File content ('${detected.mime}') does not match '${ext}'`,
          ERROR_CODES.VALIDATION_ERROR,
        );
      }
      await verifyTextContent(file.path);
    } else {
      if (!detected || !rule.expectedSniffedMimes?.includes(detected.mime)) {
        throw new BadRequestError(
          `Uploaded file content does not match '${ext}'`,
          ERROR_CODES.VALIDATION_ERROR,
        );
      }
    }

    file.mimetype =
      typeof rule.canonicalMime === "function"
        ? rule.canonicalMime(file.mimetype)
        : rule.canonicalMime;
  }
}

function buildUploadMiddleware(options: {
  rules: Record<string, UploadRule>;
  maxFileSizeBytes: number;
  maxFiles: number;
  invokeMulter: (instance: multer.Multer) => (
    req: Request,
    res: Response,
    cb: (err?: unknown) => void,
  ) => void;
}) {
  const diskStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      storage.ensureDirectories();
      cb(null, storage.getTempDir());
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!/^\.[a-z0-9]{1,10}$/.test(ext)) {
        return cb(
          new BadRequestError(
            "Unsupported file extension",
            ERROR_CODES.VALIDATION_ERROR,
          ),
          "",
        );
      }
      const tempName = `${crypto.randomUUID()}${ext}`;
      const tempPath = path.join(storage.getTempDir(), tempName);
      const tracked = ((req as UploadTrackedRequest).uploadedTempPaths ??= []);
      tracked.push(tempPath);
      cb(null, tempName);
    },
  });

  const fileFilter = (
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback,
  ) => {
    const check = getValidatedRule(
      file.originalname,
      file.mimetype,
      options.rules,
    );
    if ("error" in check) {
      return cb(new BadRequestError(check.error, ERROR_CODES.VALIDATION_ERROR));
    }
    return cb(null, true);
  };

  const multerInstance = multer({
    storage: diskStorage,
    limits: {
      fileSize: options.maxFileSizeBytes,
      files: options.maxFiles,
    },
    fileFilter,
  });

  const middleware = options.invokeMulter(multerInstance);

  return (req: Request, res: Response, next: NextFunction) => {
    storage.ensureDirectories();

    let clientAborted = false;
    const cleanupOnAbort = () => {
      clientAborted = true;
      void cleanupUploadedTempFiles(req);
    };
    const cleanupOnClose = () => {
      if (!res.writableEnded) {
        clientAborted = true;
      }
      void cleanupUploadedTempFiles(req);
    };

    req.once("aborted", cleanupOnAbort);
    res.once("close", cleanupOnClose);
    res.once("finish", () => {
      void cleanupUploadedTempFiles(req);
    });

    middleware(req, res, async (err?: unknown) => {
      if (err) {
        await cleanupUploadedTempFiles(req);
        return next(err);
      }

      if (clientAborted) {
        await cleanupUploadedTempFiles(req);
        return;
      }

      const files: Express.Multer.File[] = [];
      if (req.file) files.push(req.file);
      if (Array.isArray(req.files)) files.push(...req.files);

      try {
        if (files.length > 0) {
          await verifyUploadedFilesContent(files, options.rules);
        }
        return next();
      } catch (verifyErr) {
        await cleanupUploadedTempFiles(req);
        return next(verifyErr);
      }
    });
  };
}

export function uploadAvatar(fieldName: "avatar" | "groupAvatar") {
  return buildUploadMiddleware({
    rules: AVATAR_RULES,
    maxFileSizeBytes: 5 * 1024 * 1024,
    maxFiles: 1,
    invokeMulter: (instance) => instance.single(fieldName),
  });
}

export function uploadAttachments(
  fieldName: string = "attachments",
  maxFiles: number = 10,
) {
  return buildUploadMiddleware({
    rules: ATTACHMENT_RULES,
    maxFileSizeBytes: Number(env.MAX_FILE_SIZE_MB) * 1024 * 1024,
    maxFiles,
    invokeMulter: (instance) => instance.array(fieldName, maxFiles),
  });
}
