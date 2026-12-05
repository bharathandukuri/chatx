import { useEffect, useRef, useState } from "react";
import {
  Download,
  FileText,
  Film,
  ImageOff,
  Maximize2,
  Pause,
  Play,
} from "lucide-react";
import {
  formatFileSize,
  getAttachmentKind,
  getFileUrl,
} from "@/lib/attachment-utils";
import {
  buildAttachmentMediaId,
  formatAudioDuration,
} from "@/lib/message-stream-utils";
import { cn } from "@/lib/utils";
import type { OpenMediaRequest } from "@/pages/dashboard/message-bubble";
import type { FileDetails } from "@/types/file-details";

type MessageAttachmentsProps = {
  messageId: string;
  attachments: FileDetails[];
  isOwn?: boolean;
  isSending?: boolean;
  progress?: number;
  onOpenMedia?: (request: OpenMediaRequest) => void;
};

function UploadProgressRing({ progress = 0 }: { progress?: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Uploading ${clamped}%`}
      className="relative flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white shadow-sm backdrop-blur-xs"
    >
      <svg className="h-9 w-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          className="text-white/25"
        />
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="text-white transition-[stroke-dashoffset] duration-150 motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute text-[9px] font-bold tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}

function AudioPlayerCard({
  file,
  fileUrl,
  isOwn,
  isSending,
  progress,
}: {
  file: FileDetails;
  fileUrl?: string;
  isOwn: boolean;
  isSending: boolean;
  progress?: number;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onLoaded = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener("loadedmetadata", onLoaded);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);

    return () => {
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
    };
  }, [fileUrl]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || isSending || !fileUrl) return;
    if (audio.paused) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(event.target.value);
    if (audioRef.current && Number.isFinite(nextTime)) {
      audioRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const fileName = file.name ?? "Voice note";
  const maxVal = duration > 0 ? duration : 1;

  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-xl border px-3 py-2.5",
        isOwn
          ? "border-[var(--bubble-sent-border)] bg-[var(--quote-sent-bg)]"
          : "border-[var(--bubble-received-border)] bg-[var(--quote-received-bg)]"
      )}
    >
      {fileUrl && !isSending && (
        <audio ref={audioRef} src={fileUrl} preload="metadata" />
      )}

      {isSending ? (
        <UploadProgressRing progress={progress} />
      ) : (
        <button
          type="button"
          onClick={togglePlay}
          disabled={!fileUrl}
          aria-label={isPlaying ? `Pause ${fileName}` : `Play ${fileName}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xs transition-colors outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring disabled:bg-primary-disabled disabled:text-primary-disabled-foreground motion-reduce:transition-none"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
          )}
        </button>
      )}

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-xs font-semibold text-foreground">
            {fileName}
          </p>
          <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
            {formatAudioDuration(currentTime)} /{" "}
            {duration > 0 ? formatAudioDuration(duration) : "--:--"}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={maxVal}
          step={0.1}
          value={Math.min(currentTime, maxVal)}
          onChange={handleSeek}
          disabled={isSending || !fileUrl}
          aria-label={`Seek ${fileName}`}
          className="h-1.5 w-full cursor-pointer accent-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />

        {file.size ? (
          <p className="text-[10px] text-muted-foreground tabular-nums">
            {formatFileSize(file.size)}
          </p>
        ) : null}
      </div>

      {!isSending && fileUrl && (
        <a
          href={fileUrl}
          download={fileName}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Download ${fileName}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

/**
 * Renders chat media and file attachments using Option B tokens: 1/2/3/4+ image
 * grids opening a lightbox, inline video + expand control, custom audio player,
 * file download cards, and SVG circular upload progress indicators.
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
            visibleImages.length === 1 ? "grid-cols-1" : "grid-cols-2"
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
                  "group/img relative block w-full overflow-hidden rounded-lg bg-black/5 text-left outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-2 focus-visible:outline-[#121011]",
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
                      ? "max-h-72"
                      : isThreeFeatured
                        ? "h-[260px]"
                        : "h-32"
                  )}
                />

                {isOverflowTile && !isSending && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/55 text-lg font-bold text-white tabular-nums backdrop-blur-[1px]">
                    +{extraImageCount}
                  </div>
                )}

                {isSending && progress !== undefined && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/35 backdrop-blur-[1px]">
                    <UploadProgressRing progress={progress} />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {videos.map(({ file, fileUrl, mediaId }) => {
        const label = file.name ?? "Video";
        return (
          <div
            key={mediaId}
            className="overflow-hidden rounded-xl border border-border/50 bg-black/90"
          >
            {fileUrl && !isSending ? (
              <div className="relative">
                <video
                  controls
                  preload="metadata"
                  playsInline
                  src={fileUrl}
                  aria-label={label}
                  className="max-h-60 w-full object-contain"
                />
                {onOpenMedia && (
                  <button
                    type="button"
                    aria-label={`Expand ${label} in media preview`}
                    onClick={(event) =>
                      onOpenMedia({
                        mediaId,
                        triggerEl: event.currentTarget,
                      })
                    }
                    className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-xs transition-colors outline-none hover:bg-black/85 focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none"
                  >
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex h-36 items-center justify-center gap-3 px-4 text-white">
                {isSending && progress !== undefined ? (
                  <UploadProgressRing progress={progress} />
                ) : (
                  <Film className="h-6 w-6 opacity-80" aria-hidden="true" />
                )}
                <span className="truncate text-xs font-medium">{label}</span>
              </div>
            )}

            <div
              className={cn(
                "flex items-center justify-between gap-2 px-3 py-1.5 text-xs",
                isOwn
                  ? "bg-[var(--quote-sent-bg)] text-[var(--quote-sent-foreground)]"
                  : "bg-[var(--quote-received-bg)] text-[var(--bubble-received-foreground)]"
              )}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <Film className="h-3.5 w-3.5 shrink-0 text-primary-text" aria-hidden="true" />
                <span className="truncate font-medium">{label}</span>
                {file.size ? (
                  <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                    ({formatFileSize(file.size)})
                  </span>
                ) : null}
              </div>
              {fileUrl && !isSending && (
                <a
                  href={fileUrl}
                  download={label}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Download ${label}`}
                  className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        );
      })}

      {audios.map(({ file, fileUrl, mediaId }) => (
        <AudioPlayerCard
          key={mediaId}
          file={file}
          fileUrl={fileUrl}
          isOwn={isOwn}
          isSending={isSending}
          progress={progress}
        />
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
            download={isSending || !fileUrl ? undefined : label}
            target={isSending || !fileUrl ? undefined : "_blank"}
            rel="noopener noreferrer"
            className={cn(
              "relative flex items-center gap-3 overflow-hidden rounded-xl border px-3 py-2.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
              isOwn
                ? "border-[var(--bubble-sent-border)] bg-[var(--quote-sent-bg)] text-[var(--quote-sent-foreground)] hover:opacity-95"
                : "border-[var(--bubble-received-border)] bg-[var(--quote-received-bg)] text-[var(--bubble-received-foreground)] hover:bg-row-hover",
              isSending || !fileUrl ? "cursor-default" : "cursor-pointer"
            )}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
              {isSending && progress !== undefined ? (
                <UploadProgressRing progress={progress} />
              ) : (
                <FileText className="h-5 w-5" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{label}</p>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                {ext && <span className="font-semibold">{ext}</span>}
                {file.size ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatFileSize(file.size)}</span>
                  </>
                ) : null}
              </div>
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
