import React, { useEffect, useRef, useState } from "react";
import { FileText, Pause, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatFileSize,
  type PendingAttachment,
} from "@/lib/attachment-utils";

type PendingAttachmentsProps = {
  items: PendingAttachment[];
  onRemove: (id: string) => void;
};

function AudioPreviewPlayer({ url, name }: { url: string; name: string }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => setIsPlaying(false);
    const handlePause = () => setIsPlaying(false);
    const handlePlay = () => setIsPlaying(true);

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("play", handlePlay);

    return () => {
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("play", handlePlay);
    };
  }, []);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      void audioRef.current.play();
    }
  };

  return (
    <div className="flex w-56 shrink-0 items-center gap-3 rounded-xl border border-border/80 bg-muted/40 p-2 text-sm shadow-xs transition-colors hover:bg-muted/60">
      <audio ref={audioRef} src={url} className="hidden" />
      <Button
        type="button"
        variant="secondary"
        size="icon"
        onClick={togglePlay}
        className="h-8 w-8 shrink-0 rounded-lg bg-emerald-500/10 text-emerald-600 shadow-xs transition-all hover:bg-emerald-500 hover:text-white"
      >
        {isPlaying ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="ml-0.5 h-4 w-4 fill-current" />
        )}
      </Button>
      <div className="flex min-h-8 min-w-0 flex-1 flex-col justify-center">
        <span className="truncate text-xs font-medium tracking-tight text-foreground">
          {name}
        </span>
        <span className="text-[10px] font-normal text-muted-foreground/80">
          {isPlaying ? "Playing preview..." : "Audio attachment"}
        </span>
      </div>
    </div>
  );
}

function VideoPreviewPlayer({ url }: { url: string }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      void videoRef.current.play();
      setIsPlaying(true);
    }
  };

  return (
    <div
      className="group/video relative h-20 w-20 cursor-pointer overflow-hidden rounded-xl border border-border bg-black shadow-xs transition-all hover:border-muted-foreground/30"
      onClick={togglePlay}
    >
      <video
        ref={videoRef}
        src={url}
        className="h-full w-full object-cover"
        preload="metadata"
        playsInline
      />
      <div
        className={`absolute inset-0 flex items-center justify-center bg-black/30 transition-opacity ${isPlaying ? "opacity-0 group-hover/video:opacity-100" : "opacity-100"}`}
      >
        <div className="rounded-full bg-background/90 p-1.5 text-foreground shadow-sm transition-transform group-hover/video:scale-105">
          {isPlaying ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          )}
        </div>
      </div>
    </div>
  );
}

export function PendingAttachments({ items, onRemove }: PendingAttachmentsProps) {
  if (items.length === 0) return null;

  return (
    <div className="no-scrollbar flex w-full items-center gap-3 overflow-x-auto pt-1 pb-2">
      {items.map((item) => (
        <div
          key={item.id}
          className="group relative flex shrink-0 items-center select-none"
        >
          {item.kind === "image" && item.previewUrl ? (
            <div className="h-20 w-20 overflow-hidden rounded-xl border border-border bg-muted shadow-xs transition-all hover:border-muted-foreground/30">
              <img
                src={item.previewUrl}
                alt={item.file.name}
                className="h-full w-full object-cover"
              />
            </div>
          ) : item.kind === "video" && item.previewUrl ? (
            <VideoPreviewPlayer url={item.previewUrl} />
          ) : item.kind === "audio" && item.previewUrl ? (
            <AudioPreviewPlayer url={item.previewUrl} name={item.file.name} />
          ) : (
            <div className="flex w-44 items-center gap-2 rounded-xl border border-border/80 bg-muted/40 p-2 text-sm shadow-xs">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1 pr-1">
                <p className="truncate text-xs font-medium text-foreground">
                  {item.file.name}
                </p>
                {item.file.size > 0 && (
                  <p className="text-[10px] text-muted-foreground">
                    {formatFileSize(item.file.size)}
                  </p>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => onRemove(item.id)}
            className="absolute -top-1.5 -right-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-background/95 text-muted-foreground opacity-100 shadow-xs transition-all hover:scale-105 hover:text-foreground md:opacity-0 md:group-hover:opacity-100"
            aria-label={`Remove ${item.file.name}`}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
