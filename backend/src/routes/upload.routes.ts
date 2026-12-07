import fs from "node:fs";
import path from "node:path";
import { NextFunction, Request, Response, Router } from "express";
import { uploadsReadLimiter } from "@/middlewares/rateLimiter";
import { storage } from "@/storage";
import { BadRequestError, ERROR_CODES, NotFoundError } from "@/utils/app-error";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".doc": "application/msword",
  ".xls": "application/vnd.ms-excel",
  ".ppt": "application/vnd.ms-powerpoint",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
};

const AUDIO_EXTENSIONS = new Set([".mp3", ".wav", ".ogg", ".m4a", ".aac"]);

function hasRawTraversalAttempt(originalUrl: string): boolean {
  return /(%2e%2e|%2f|%5c|\.\.|\\|\0)/i.test(originalUrl);
}

const uploadRoutes = Router();

uploadRoutes.get(
  "/:category/:filename",
  uploadsReadLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (hasRawTraversalAttempt(req.originalUrl)) {
        throw new BadRequestError("Invalid file path", ERROR_CODES.VALIDATION_ERROR);
      }

      const category = String(req.params.category ?? "");
      const filename = String(req.params.filename ?? "");
      const resolvedPath = storage.resolveFilePath(category, filename);

      try {
        const stat = await fs.promises.stat(resolvedPath);
        if (!stat.isFile()) {
          throw new NotFoundError("File not found", ERROR_CODES.BAD_REQUEST);
        }
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") {
          throw new NotFoundError("File not found", ERROR_CODES.BAD_REQUEST);
        }
        throw err;
      }

      const ext = path.extname(resolvedPath).toLowerCase();
      const isWebmAudio = category === "attachments" && ext === ".webm";
      const contentType = isWebmAudio
        ? "audio/webm"
        : (MIME_BY_EXT[ext] ?? "application/octet-stream");
      const isDocumentInAttachments =
        category === "attachments" && !AUDIO_EXTENSIONS.has(ext) && !isWebmAudio;
      const disposition = isDocumentInAttachments ? "attachment" : "inline";

      return res.sendFile(
        resolvedPath,
        {
          dotfiles: "deny",
          headers: {
            "Content-Type": contentType,
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "Content-Disposition": disposition,
            "Cache-Control": "public, max-age=31536000, immutable",
            "Cross-Origin-Resource-Policy": "cross-origin",
          },
        },
        (err) => {
          if (err && !res.headersSent) {
            next(err);
          }
        },
      );
    } catch (err) {
      return next(err);
    }
  },
);

uploadRoutes.use((req: Request, _res: Response, next: NextFunction) => {
  if (hasRawTraversalAttempt(req.originalUrl)) {
    return next(
      new BadRequestError("Invalid file path", ERROR_CODES.VALIDATION_ERROR),
    );
  }
  return next(new NotFoundError("File not found", ERROR_CODES.BAD_REQUEST));
});

export default uploadRoutes;
