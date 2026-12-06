import { useEffect, useRef, useState } from "react";
import { FileText, Music, Pause, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatFileSize,
  type AttachmentKind,
  type PendingAttachment,
} from "@/lib/attachment-utils";
import { UploadProgressRing } from "@/pages/dashboard/components/upload-progress-ring";

export type UploadingAttachmentItem = {
  id: string;
  localId: string;
  fileName: string;
  size?: number;
  kind: AttachmentKind;
  previewUrl?: string;
  progress: number;
};

type PendingAttachmentsProps = {
  items: PendingAttachment[];
  uploadingItems?: UploadingAttachmentItem[];
  onRemove: (id: string) => void;
  onCancelUpload?: (localId: string) => void;
};

function AudioChip({
  url,
  name,
  size,
}: {
  url: string;
  name: string;
  size?: number;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onEnded = () => setIsPlaying(false);
    const onPause = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);

    audio.addEventListener("ended", onEnded);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("play", onPlay);

    return () => {
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) audio.pause();
    else void audio.play().catch(() => {});
  };

  return (
    <div className="flex w-56 shrink-0 items-center gap-2.5 rounded-xl border border-border bg-card p-2 text-sm shadow-2xs">
      {url && <audio ref={audioRef} src={url} className="hidden" preload="metadata" />}
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label={isPlaying ? `Pause preview of ${name}` : `Play preview of ${name}`}
        onClick={togglePlay}
        className="h-9 w-9 shrink-0 rounded-lg bg-primary/10 text-primary-text hover:bg-primary/20"
      >
        {isPlaying ? (
          <Pause className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
        )}
      </Button>
      <div className="min-w-0 flex-1 pr-2">
        <p className="truncate text-xs font-medium text-foreground">{name}</p>
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {size ? formatFileSize(size) : "Audio"}
        </p>
      </div>
    </div>
  );
}

function VideoThumbnail({ url }: { url: string }) {
  return (
    <div className="relative h-20 w-20 overflow-hidden rounded-xl border border-border bg-black shadow-2xs">
      <video
        src={url ? `${url}#t=0.1` : undefined}
        className="h-full w-full object-cover"
        preload="metadata"
        muted
        playsInline
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-xs">
          <Play className="ml-0.5 h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );
}

function DocumentChip({
  name,
  size,
  subtitle,
}: {
  name: string;
  size?: number;
  subtitle?: string;
}) {
  return (
    <div className="flex w-48 shrink-0 items-center gap-2.5 rounded-xl border border-border bg-card p-2 text-sm shadow-2xs">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
        <FileText className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1 pr-2">
        <p className="truncate text-xs font-medium text-foreground">{name}</p>
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {subtitle ?? (size ? formatFileSize(size) : "Document")}
        </p>
      </div>
    </div>
  );
}

export function PendingAttachments({
  items,
  uploadingItems = [],
  onRemove,
  onCancelUpload,
}: PendingAttachmentsProps) {
  if (items.length === 0 && uploadingItems.length === 0) return null;

  return (
    <div
      data-slot="pending-attachments-strip"
      className="no-scrollbar flex w-full items-center gap-2.5 overflow-x-auto pt-1 pb-2"
    >
      {uploadingItems.map((item) => (
        <div
          key={item.id}
          data-slot="pending-attachment-uploading"
          className="group relative flex shrink-0 items-center select-none"
        >
          {item.kind === "image" || item.kind === "video" ? (
            <div className="relative h-20 w-20 overflow-hidden rounded-xl border border-primary/40 bg-muted shadow-2xs">
              {item.previewUrl ? (
                item.kind === "image" ? (
                  <img
                    src={item.previewUrl}
                    alt={item.fileName}
                    className="h-full w-full object-cover opacity-70"
                  />
                ) : (
                  <video
                    src={item.previewUrl}
                    className="h-full w-full object-cover opacity-70"
                    muted
                    playsInline
                  />
                )
              ) : null}
              <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                <UploadProgressRing progress={item.progress} />
              </div>
            </div>
          ) : (
            <div className="flex w-52 shrink-0 items-center gap-2.5 rounded-xl border border-primary/40 bg-card p-2 text-sm shadow-2xs">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
                {item.kind === "audio" ? (
                  <Music className="h-4 w-4 opacity-30" aria-hidden="true" />
                ) : (
                  <FileText className="h-4 w-4 opacity-30" aria-hidden="true" />
                )}
                <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/55">
                  <UploadProgressRing progress={item.progress} />
                </div>
              </div>
              <div className="min-w-0 flex-1 pr-2">
                <p className="truncate text-xs font-medium text-foreground">
                  {item.fileName}
                </p>
                <p className="text-[11px] font-medium text-primary-text tabular-nums">
                  Uploading {item.progress}%
                </p>
              </div>
            </div>
          )}

          {onCancelUpload && (
            <button
              type="button"
              onClick={() => onCancelUpload(item.localId)}
              aria-label={`Cancel upload ${item.fileName}`}
              className="absolute -top-1.5 -right-1.5 z-20 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground shadow-xs transition-colors outline-none hover:bg-destructive-soft hover:text-destructive-soft-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      ))}

      {items.map((item) => (
        <div
          key={item.id}
          data-slot="pending-attachment-item"
          className="group relative flex shrink-0 items-center select-none"
        >
          {item.kind === "image" && item.previewUrl ? (
            <div className="h-20 w-20 overflow-hidden rounded-xl border border-border bg-muted shadow-2xs">
              <img
                src={item.previewUrl}
                alt={item.file.name}
                className="h-full w-full object-cover"
              />
            </div>
          ) : item.kind === "video" && item.previewUrl ? (
            <VideoThumbnail url={item.previewUrl} />
          ) : item.kind === "audio" ? (
            <AudioChip
              url={item.previewUrl}
              name={item.file.name}
              size={item.file.size}
            />
          ) : (
            <DocumentChip name={item.file.name} size={item.file.size} />
          )}

          <button
            type="button"
            onClick={() => onRemove(item.id)}
            aria-label={`Remove ${item.file.name}`}
            className="absolute -top-1.5 -right-1.5 z-20 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-xs transition-colors outline-none hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
