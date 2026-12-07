import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Download, Loader2, Pause, Play } from "lucide-react";
import { MediaSeekBar } from "@/components/ui/media-seek-bar";
import { formatFileSize } from "@/lib/attachment-utils";
import {
  registerActiveMedia,
  releaseActiveMedia,
} from "@/lib/media-playback-controller";
import {
  getNextPlaybackRate,
  isFiniteMediaDuration,
  probeInfinityMediaDuration,
  resolveDisplayDurationState,
  type PlaybackSpeed,
} from "@/lib/media-player-utils";
import { cn } from "@/lib/utils";
import { UploadProgressRing } from "@/pages/dashboard/components/upload-progress-ring";
import type { FileDetails } from "@/types/file-details";

export type AudioPlayerCardProps = {
  mediaId?: string;
  file: FileDetails;
  fileUrl?: string;
  isOwn?: boolean;
  isSending?: boolean;
  progress?: number;
};

/**
 * Token-styled compact audio message card (no waveform) with lazy metadata
 * preload, Chrome `Infinity`-duration fallback, 1x/1.5x/2x playback rate
 * cycling, single-active-player coordination, and accessible slider controls.
 */
export function AudioPlayerCard({
  mediaId: providedMediaId,
  file,
  fileUrl,
  isOwn = false,
  isSending = false,
  progress,
}: AudioPlayerCardProps) {
  const generatedId = useId();
  const controllerId = providedMediaId ?? `audio-${generatedId}`;
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [prevFileUrl, setPrevFileUrl] = useState(fileUrl);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<PlaybackSpeed>(1);
  const [isScrubbing, setIsScrubbing] = useState(false);

  if (fileUrl !== prevFileUrl) {
    setPrevFileUrl(fileUrl);
    setHasError(false);
    setIsPlaying(false);
    setIsBuffering(false);
    setCurrentTime(0);
    setDuration(0);
  }

  const playbackRateRef = useRef<PlaybackSpeed>(playbackRate);
  const isScrubbingRef = useRef(isScrubbing);
  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);
  useEffect(() => {
    isScrubbingRef.current = isScrubbing;
  }, [isScrubbing]);

  const fileName = file.name ?? "Voice note";
  const showError = !isSending && (hasError || !fileUrl);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || isSending || !fileUrl) return;

    let cancelProbe: (() => void) | null = null;

    const handleLoadedMetadata = () => {
      cancelProbe?.();
      cancelProbe = probeInfinityMediaDuration(audio, (resolved) => {
        setDuration(resolved);
      });
    };

    const handleDurationChange = () => {
      setDuration(isFiniteMediaDuration(audio.duration) ? audio.duration : 0);
    };

    const handleTimeUpdate = () => {
      if (!isScrubbingRef.current) {
        setCurrentTime(audio.currentTime || 0);
      }
    };

    const handlePlay = () => {
      registerActiveMedia(controllerId, () => {
        audio.pause();
      });
      audio.playbackRate = playbackRateRef.current;
      setIsPlaying(true);
    };

    const handlePause = () => {
      releaseActiveMedia(controllerId);
      setIsPlaying(false);
      setIsBuffering(false);
    };

    const handleEnded = () => {
      releaseActiveMedia(controllerId);
      setIsPlaying(false);
      setIsBuffering(false);
      setCurrentTime(0);
    };

    const handleWaiting = () => {
      if (!audio.paused) setIsBuffering(true);
    };

    const handleReady = () => {
      setIsBuffering(false);
    };

    const handleError = () => {
      releaseActiveMedia(controllerId);
      setIsPlaying(false);
      setIsBuffering(false);
      setHasError(true);
    };

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("durationchange", handleDurationChange);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("playing", handleReady);
    audio.addEventListener("canplay", handleReady);
    audio.addEventListener("error", handleError);

    if (audio.error) {
      handleError();
    } else if (audio.readyState >= 1) {
      handleLoadedMetadata();
    }

    return () => {
      cancelProbe?.();
      releaseActiveMedia(controllerId);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("durationchange", handleDurationChange);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("playing", handleReady);
      audio.removeEventListener("canplay", handleReady);
      audio.removeEventListener("error", handleError);
    };
  }, [controllerId, fileUrl, isSending]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || isSending || showError) return;
    if (audio.paused) {
      registerActiveMedia(controllerId, () => {
        audio.pause();
      });
      audio.playbackRate = playbackRate;
      void audio.play().catch(() => {
        releaseActiveMedia(controllerId);
        setIsPlaying(false);
        setIsBuffering(false);
      });
    } else {
      audio.pause();
    }
  };

  const handleCycleSpeed = () => {
    const nextRate = getNextPlaybackRate(playbackRate);
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const handleSeek = (nextTime: number) => {
    const audio = audioRef.current;
    if (!audio || isSending || showError) return;
    if (duration > 0) {
      audio.currentTime = Math.max(0, Math.min(duration, nextTime));
      setCurrentTime(audio.currentTime);
    }
  };

  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a")) return;
    event.preventDefault();
    event.stopPropagation();
    togglePlay();
  };

  const displayState = resolveDisplayDurationState({
    currentTime,
    rawDuration: duration,
  });

  if (showError) {
    return (
      <div
        data-no-longpress="true"
        data-slot="audio-player-error"
        className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive-soft/60 px-3 py-2.5 text-destructive-soft-foreground"
      >
        <div className="flex min-w-0 items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">{fileName}</p>
            <p className="text-[11px]">Audio unavailable</p>
          </div>
        </div>
        {fileUrl && (
          <a
            href={fileUrl}
            download={fileName}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-destructive/35 bg-background/80 px-2.5 text-xs font-medium text-destructive-soft-foreground transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download
          </a>
        )}
      </div>
    );
  }

  return (
    <div
      tabIndex={isSending ? -1 : 0}
      role="region"
      aria-label={`Audio message: ${fileName}`}
      data-no-longpress="true"
      data-slot="audio-player-card"
      onKeyDown={handleCardKeyDown}
      className={cn(
        "flex min-h-[72px] items-center gap-2.5 rounded-xl border px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
          aria-label={isPlaying ? `Pause ${fileName}` : `Play ${fileName}`}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xs transition-colors outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring disabled:bg-primary-disabled disabled:text-primary-disabled-foreground motion-reduce:transition-none"
        >
          {isBuffering ? (
            <Loader2
              className="h-4.5 w-4.5 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : isPlaying ? (
            <Pause className="h-4.5 w-4.5" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-4.5 w-4.5" aria-hidden="true" />
          )}
        </button>
      )}

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-xs font-semibold text-foreground">
            {fileName}
          </p>
          <span
            data-slot="audio-time-display"
            className="shrink-0 text-[11px] font-medium text-muted-foreground tabular-nums"
          >
            {displayState.timeDisplay}
          </span>
        </div>

        <MediaSeekBar
          value={displayState.isDurationKnown ? currentTime : 0}
          max={displayState.isDurationKnown ? displayState.duration : 1}
          progressPercent={displayState.progressPercent}
          ariaLabel={`Seek ${fileName}`}
          ariaValueText={
            displayState.totalLabel
              ? `${displayState.elapsedLabel} of ${displayState.totalLabel}`
              : `Elapsed ${displayState.elapsedLabel}`
          }
          disabled={isSending || !displayState.isDurationKnown}
          step={5}
          variant="audio"
          onScrubStart={() => setIsScrubbing(true)}
          onScrubEnd={() => setIsScrubbing(false)}
          onChange={handleSeek}
        />

        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[11px] text-muted-foreground tabular-nums">
            {file.size ? formatFileSize(file.size) : "Audio"}
          </p>

          <div className="flex shrink-0 items-center gap-0.5">
            {!isSending && (
              <button
                type="button"
                onClick={handleCycleSpeed}
                aria-label={`Playback speed ${playbackRate}x`}
                className="-my-2 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring md:my-0 md:min-h-7 md:min-w-9"
              >
                <span
                  className={cn(
                    "inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors motion-reduce:transition-none",
                    playbackRate !== 1
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-input-border bg-background/80 text-foreground hover:bg-row-hover"
                  )}
                >
                  {playbackRate}x
                </span>
              </button>
            )}

            {!isSending && fileUrl && (
              <a
                href={fileUrl}
                download={fileName}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Download ${fileName}`}
                className="-my-2 -mr-1.5 flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:my-0 md:mr-0 md:min-h-7 md:min-w-7"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AudioPlayerCard;
