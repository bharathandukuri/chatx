import { lazy, Suspense, useState } from "react";
import { Download, FileText, ImageOff } from "lucide-react";
import {
  formatFileSize,
  getAttachmentKind,
  getFileUrl,
} from "@/lib/attachment-utils";
import { buildAttachmentMediaId } from "@/lib/message-stream-utils";
import { cn } from "@/lib/utils";
import type { OpenMediaRequest } from "@/pages/dashboard/message-bubble";
import { UploadProgressRing } from "@/pages/dashboard/components/upload-progress-ring";
import type { FileDetails } from "@/types/file-details";

const LazyAudioPlayerCard = lazy(() => import("./audio-player-card"));
const LazyVideoPlayerCard = lazy(() => import("./video-player-card"));

type MessageAttachmentsProps = {
  messageId: string;
  attachments: FileDetails[];
  isOwn?: boolean;
  isSending?: boolean;
  progress?: number;
  onOpenMedia?: (request: OpenMediaRequest) => void;
};

/**
 * Renders chat media and file attachments using Option B tokens: 1/2/3/4+ image
 * grids opening a lightbox, lazy-loaded custom video & audio players, file
 * download cards, and SVG circular upload progress indicators.
 */
export function MessageAttachments({
  messageId,
  attachments,
  isOwn = false,
  isSending = false,
  progress,
  onOpenMedia,
}: MessageAttachmentsProps) {
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());

  if (!attachments.length) return null;

  const indexed = attachments.map((file, originalIndex) => ({
    file,
    originalIndex,
    kind: getAttachmentKind(file.type, file.url),
    fileUrl: getFileUrl(file.url),
    mediaId: buildAttachmentMediaId(messageId, file, originalIndex),
  }));

  const images = indexed.filter((item) => item.kind === "image");
  const videos = indexed.filter((item) => item.kind === "video");
  const audios = indexed.filter((item) => item.kind === "audio");
  const files = indexed.filter((item) => item.kind === "file");

  const visibleImages = images.slice(0, 4);
  const extraImageCount = Math.max(0, images.length - 4);

  const handleImageError = (mediaId: string) => {
    setFailedImages((prev) => {
      if (prev.has(mediaId)) return prev;
      const next = new Set(prev);
      next.add(mediaId);
      return next;
    });
  };

  return (
    <div className="space-y-1.5 p-1.5">
      {visibleImages.length > 0 && (
        <div
          className={cn(
            "grid gap-1 overflow-hidden rounded-xl",
            visibleImages.length === 1
              ? "w-[min(68vw,20rem)] max-w-full grid-cols-1"
              : "w-[min(74vw,22rem)] max-w-full grid-cols-2"
          )}
        >
          {visibleImages.map(({ file, fileUrl, mediaId }, idx) => {
            const label = file.name ?? "Image";
            const sizeText = file.size ? ` (${formatFileSize(file.size)})` : "";
            const isThreeFeatured = visibleImages.length === 3 && idx === 0;
            const isOverflowTile = idx === 3 && extraImageCount > 0;
            const isBroken = !fileUrl || failedImages.has(mediaId);

            if (isBroken) {
              return (
                <div
                  key={mediaId}
                  title={`${label}${sizeText}`}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border border-border/50 px-3 py-3 text-xs",
                    isThreeFeatured && "row-span-2",
                    isOwn
                      ? "bg-[var(--quote-sent-bg)] text-[var(--quote-sent-muted)]"
                      : "bg-[var(--quote-received-bg)] text-[var(--bubble-received-muted)]"
                  )}
                >
                  <ImageOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </div>
              );
            }

            return (
              <button
                key={mediaId}
                type="button"
                disabled={isSending}
                aria-label={`Open ${label}${sizeText} in media preview`}
                onClick={(event) => {
                  if (!isSending) {
                    onOpenMedia?.({
                      mediaId,
                      triggerEl: event.currentTarget,
                    });
                  }
                }}
                className={cn(
                  "group/img relative block w-full overflow-hidden rounded-lg bg-media-tile-bg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring-inverse focus-visible:outline-2 focus-visible:outline-media-focus-outline",
                  isThreeFeatured && "row-span-2",
                  isSending ? "cursor-default" : "cursor-pointer"
                )}
              >
                <img
                  src={fileUrl}
                  alt={label}
                  onError={() => handleImageError(mediaId)}
                  className={cn(
                    "w-full object-cover transition-transform duration-150 motion-reduce:transition-none",
                    !isSending && "group-hover/img:scale-[1.02]",
                    visibleImages.length === 1
                      ? "aspect-[4/3] max-h-72"
                      : isThreeFeatured
                        ? "h-[260px]"
                        : "h-32"
                  )}
                />

                {isOverflowTile && !isSending && (
                  <div className="absolute inset-0 flex items-center justify-center bg-media-overlay-bg text-lg font-bold text-media-overlay-foreground tabular-nums backdrop-blur-[1px]">
                    +{extraImageCount}
                  </div>
                )}

                {isSending && progress !== undefined && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-media-overlay-subtle-bg backdrop-blur-[1px]">
                    <UploadProgressRing progress={progress} />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {videos.map(({ file, fileUrl, mediaId }) => (
        <div key={mediaId} className="w-[min(74vw,24rem)] max-w-full">
          <Suspense
            fallback={
              <div
                data-no-longpress="true"
                className="aspect-video max-h-72 w-full animate-pulse rounded-xl border border-border/50 bg-muted/60 motion-reduce:animate-none"
              />
            }
          >
            <LazyVideoPlayerCard
              mediaId={mediaId}
              file={file}
              fileUrl={fileUrl}
              isOwn={isOwn}
              isSending={isSending}
              progress={progress}
              onOpenMedia={onOpenMedia}
            />
          </Suspense>
        </div>
      ))}

      {audios.map(({ file, fileUrl, mediaId }) => (
        <div key={mediaId} className="w-[min(70vw,19rem)] max-w-full">
          <Suspense
            fallback={
              <div
                data-no-longpress="true"
                className={cn(
                  "h-[72px] w-full animate-pulse rounded-xl border motion-reduce:animate-none",
                  isOwn
                    ? "border-[var(--bubble-sent-border)] bg-[var(--quote-sent-bg)]"
                    : "border-[var(--bubble-received-border)] bg-[var(--quote-received-bg)]"
                )}
              />
            }
          >
            <LazyAudioPlayerCard
              mediaId={mediaId}
              file={file}
              fileUrl={fileUrl}
              isOwn={isOwn}
              isSending={isSending}
              progress={progress}
            />
          </Suspense>
        </div>
      ))}

      {files.map(({ file, fileUrl, mediaId }) => {
        const label = file.name ?? "Attachment";
        const ext = label.includes(".")
          ? label.split(".").pop()?.toUpperCase().slice(0, 5)
          : "FILE";
        return (
          <a
            key={mediaId}
            href={isSending || !fileUrl ? undefined : fileUrl}
            download={label}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (isSending || !fileUrl) e.preventDefault();
            }}
            className={cn(
              "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
              isOwn
                ? "border-[var(--bubble-sent-border)] bg-[var(--quote-sent-bg)] hover:bg-[var(--quote-sent-bg)]/80"
                : "border-[var(--bubble-received-border)] bg-[var(--quote-received-bg)] hover:bg-row-hover"
            )}
          >
            {isSending ? (
              <UploadProgressRing progress={progress} />
            ) : (
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                  isOwn
                    ? "bg-primary/15 text-[var(--bubble-sent-foreground)]"
                    : "bg-primary/10 text-primary-text"
                )}
              >
                <FileText className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">
                {label}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {ext}
                {file.size ? ` · ${formatFileSize(file.size)}` : ""}
              </p>
            </div>
            {!isSending && fileUrl && (
              <Download
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
          </a>
        );
      })}
    </div>
  );
}
