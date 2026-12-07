import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Film,
  Loader2,
  Maximize,
  Maximize2,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { MediaSeekBar } from "@/components/ui/media-seek-bar";
import { formatFileSize } from "@/lib/attachment-utils";
import {
  registerActiveMedia,
  releaseActiveMedia,
} from "@/lib/media-playback-controller";
import {
  computeBufferedPercent,
  isFiniteMediaDuration,
  probeInfinityMediaDuration,
  resolveDisplayDurationState,
  stepSeekTime,
} from "@/lib/media-player-utils";
import { cn } from "@/lib/utils";
import type { OpenMediaRequest } from "@/pages/dashboard/message-bubble";
import { UploadProgressRing } from "@/pages/dashboard/components/upload-progress-ring";
import type { FileDetails } from "@/types/file-details";

export type VideoPlayerCardProps = {
  mediaId: string;
  file: FileDetails;
  fileUrl?: string;
  isOwn?: boolean;
  isSending?: boolean;
  progress?: number;
  onOpenMedia?: (request: OpenMediaRequest) => void;
};

const AUTO_HIDE_DELAY_MS = 2500;

/**
 * Custom token-styled inline video card with lazy metadata poster frame,
 * duration badge, auto-hiding controls (2.5s), buffered seek slider, desktop
 * volume control, fullscreen + keyboard shortcuts, scroll/visibility auto-pause,
 * and shared single-playback coordination.
 */
export function VideoPlayerCard({
  mediaId,
  file,
  fileUrl,
  isOwn = false,
  isSending = false,
  progress,
  onOpenMedia,
}: VideoPlayerCardProps) {
  const generatedId = useId();
  const controllerId = mediaId || `video-${generatedId}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [prevFileUrl, setPrevFileUrl] = useState(fileUrl);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [naturalAspect, setNaturalAspect] = useState<{
    w: number;
    h: number;
  } | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);

  if (fileUrl !== prevFileUrl) {
    setPrevFileUrl(fileUrl);
    setHasStarted(false);
    setIsPlaying(false);
    setIsBuffering(false);
    setHasError(false);
    setCurrentTime(0);
    setDuration(0);
    setBufferedPercent(0);
    setNaturalAspect(null);
    setControlsVisible(true);
  }

  const isScrubbingRef = useRef(isScrubbing);
  const isFocusWithinRef = useRef(isFocusWithin);
  const isPlayingRef = useRef(isPlaying);
  useEffect(() => {
    isScrubbingRef.current = isScrubbing;
  }, [isScrubbing]);
  useEffect(() => {
    isFocusWithinRef.current = isFocusWithin;
  }, [isFocusWithin]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const label = file.name ?? "Video";
  const showError = !isSending && (hasError || !fileUrl);

  const mediaSrc = fileUrl
    ? fileUrl.includes("#") || fileUrl.startsWith("blob:")
      ? fileUrl
      : `${fileUrl}#t=0.1`
    : undefined;

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleAutoHide = useCallback(() => {
    clearHideTimer();
    if (!isPlayingRef.current || isScrubbingRef.current || isFocusWithinRef.current) {
      return;
    }
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      if (isPlayingRef.current && !isScrubbingRef.current && !isFocusWithinRef.current) {
        setControlsVisible(false);
      }
    }, AUTO_HIDE_DELAY_MS);
  }, [clearHideTimer]);

  const revealControls = useCallback(
    (allowAutoHide = true) => {
      setControlsVisible(true);
      if (allowAutoHide && isPlayingRef.current) {
        scheduleAutoHide();
      } else {
        clearHideTimer();
      }
    },
    [clearHideTimer, scheduleAutoHide]
  );

  useEffect(() => {
    return () => clearHideTimer();
  }, [clearHideTimer]);

  // Attach native <video> lifecycle, metadata & buffering listeners
  useEffect(() => {
    const video = videoRef.current;
    if (!video || isSending || !fileUrl) return;

    let cancelProbe: (() => void) | null = null;

    const updateBuffered = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      setBufferedPercent(computeBufferedPercent(video.buffered, video.currentTime || 0, dur));
    };

    const handleLoadedMetadata = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        setNaturalAspect({ w: video.videoWidth, h: video.videoHeight });
      }
      cancelProbe?.();
      cancelProbe = probeInfinityMediaDuration(video, (resolved) => {
        setDuration(resolved);
        updateBuffered();
      });
    };

    const handleDurationChange = () => {
      if (isFiniteMediaDuration(video.duration)) {
        setDuration(video.duration);
        updateBuffered();
      } else {
        setDuration(0);
        setBufferedPercent(0);
      }
    };

    const handleTimeUpdate = () => {
      if (!isScrubbingRef.current) {
        setCurrentTime(video.currentTime || 0);
      }
      updateBuffered();
    };

    const handlePlay = () => {
      registerActiveMedia(controllerId, () => {
        video.pause();
      });
      const container = containerRef.current;
      const stillKeyboardFocused = Boolean(
        container &&
          (container.matches(":focus-visible") ||
            container.querySelector(":focus-visible"))
      );
      setIsFocusWithin(stillKeyboardFocused);
      isFocusWithinRef.current = stillKeyboardFocused;
      isPlayingRef.current = true;
      setHasStarted(true);
      setIsPlaying(true);
      setIsBuffering(false);
      setControlsVisible(true);
      scheduleAutoHide();
    };

    const handlePause = () => {
      releaseActiveMedia(controllerId);
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      clearHideTimer();
      setControlsVisible(true);
    };

    const handleEnded = () => {
      releaseActiveMedia(controllerId);
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      clearHideTimer();
      setControlsVisible(true);
    };

    const handleWaiting = () => {
      if (!video.paused) {
        setIsBuffering(true);
      }
    };

    const handleReady = () => {
      setIsBuffering(false);
      updateBuffered();
    };

    const handleError = () => {
      releaseActiveMedia(controllerId);
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      setHasError(true);
      clearHideTimer();
    };

    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("durationchange", handleDurationChange);
    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("progress", updateBuffered);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("waiting", handleWaiting);
    video.addEventListener("playing", handleReady);
    video.addEventListener("canplay", handleReady);
    video.addEventListener("error", handleError);

    if (video.error) {
      handleError();
    } else if (video.readyState >= 1) {
      handleLoadedMetadata();
    }

    return () => {
      cancelProbe?.();
      releaseActiveMedia(controllerId);
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("durationchange", handleDurationChange);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("progress", updateBuffered);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("waiting", handleWaiting);
      video.removeEventListener("playing", handleReady);
      video.removeEventListener("canplay", handleReady);
      video.removeEventListener("error", handleError);
    };
  }, [clearHideTimer, controllerId, fileUrl, isSending, scheduleAutoHide]);

  // Pause automatically when scrolled out of view or tab becomes hidden
  useEffect(() => {
    const container = containerRef.current;
    if (!container || isSending || showError) return;

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          const video = videoRef.current;
          if (entry && !entry.isIntersecting && video && !video.paused) {
            video.pause();
          }
        },
        { threshold: 0.25 }
      );
      observer.observe(container);
    }

    const handleVisibilityChange = () => {
      const video = videoRef.current;
      if (document.hidden && video && !video.paused) {
        video.pause();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isSending, showError]);

  // Sync browser fullscreenchange events cleanly
  useEffect(() => {
    const handleFullscreenChange = () => {
      const activeEl = document.fullscreenElement;
      const container = containerRef.current;
      const video = videoRef.current;
      setIsFullscreen(
        Boolean(activeEl && (activeEl === container || activeEl === video))
      );
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || isSending || showError) return;
    if (video.paused) {
      if (video.ended) {
        video.currentTime = 0;
      }
      registerActiveMedia(controllerId, () => {
        video.pause();
      });
      setHasStarted(true);
      setIsBuffering(video.readyState < 3);
      void video.play().catch(() => {
        releaseActiveMedia(controllerId);
        setIsPlaying(false);
        setIsBuffering(false);
      });
    } else {
      video.pause();
    }
  };

  const handleSeek = (nextTime: number) => {
    const video = videoRef.current;
    if (!video || isSending || showError) return;
    if (duration > 0) {
      video.currentTime = Math.max(0, Math.min(duration, nextTime));
      setCurrentTime(video.currentTime);
    }
    revealControls(true);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      video.volume = 0.7;
      setVolume(0.7);
    }
    revealControls(true);
  };

  const handleVolumeChange = (nextVol: number) => {
    const clamped = Math.max(0, Math.min(1, nextVol));
    const video = videoRef.current;
    if (video) {
      video.volume = clamped;
      video.muted = clamped === 0;
    }
    setVolume(clamped);
    setIsMuted(clamped === 0);
    revealControls(true);
  };

  const toggleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;

    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
      return;
    }

    if (typeof container.requestFullscreen === "function") {
      try {
        await container.requestFullscreen();
        setIsFullscreen(true);
        return;
      } catch {
        // Fallback when requestFullscreen is restricted (e.g., headless / nested iframe)
      }
    }
    setIsFullscreen((prev) => !prev);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    const keyLower = event.key.toLowerCase();

    if (event.key === "Escape" && isFullscreen) {
      event.preventDefault();
      event.stopPropagation();
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
      return;
    }

    if (keyLower === "k" || event.key === " ") {
      if (event.key === " " && target?.closest("button, a")) return;
      event.preventDefault();
      event.stopPropagation();
      togglePlay();
      revealControls(true);
      return;
    }

    if (keyLower === "m") {
      event.preventDefault();
      event.stopPropagation();
      toggleMute();
      return;
    }

    if (keyLower === "f") {
      event.preventDefault();
      event.stopPropagation();
      void toggleFullscreen();
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      if (target?.closest('[role="slider"]')) return;
      event.preventDefault();
      event.stopPropagation();
      const delta = event.key === "ArrowRight" ? 5 : -5;
      handleSeek(stepSeekTime(currentTime, delta, duration));
    }
  };

  const displayState = resolveDisplayDurationState({
    currentTime,
    rawDuration: duration,
  });

  const shouldShowControls = hasStarted && (controlsVisible || !isPlaying || isScrubbing);
  const effectiveAspect = naturalAspect
    ? `${naturalAspect.w} / ${naturalAspect.h}`
    : "16 / 9";

  return (
    <div
      data-no-longpress="true"
      data-slot="video-player-card"
      className={cn(
        "overflow-hidden rounded-xl border",
        isOwn
          ? "border-[var(--bubble-sent-border)]"
          : "border-[var(--bubble-received-border)]"
      )}
    >
      <div
        ref={containerRef}
        tabIndex={isSending || showError ? -1 : 0}
        role="region"
        aria-label={`Video player: ${label}`}
        onKeyDown={handleKeyDown}
        onFocusCapture={(e) => {
          const isKeyboardFocus = e.target.matches(":focus-visible");
          setIsFocusWithin(isKeyboardFocus);
          isFocusWithinRef.current = isKeyboardFocus;
          if (hasStarted) {
            revealControls(!isKeyboardFocus);
          }
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsFocusWithin(false);
            isFocusWithinRef.current = false;
            if (isPlayingRef.current) {
              scheduleAutoHide();
            }
          }
        }}
        onPointerMove={() => {
          if (hasStarted) revealControls(true);
        }}
        style={
          isFullscreen
            ? undefined
            : { aspectRatio: effectiveAspect }
        }
        className={cn(
          "relative w-full overflow-hidden bg-media-stage outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isFullscreen
            ? "fixed inset-0 z-(--z-lightbox) flex h-full w-full items-center justify-center rounded-none"
            : "max-h-72"
        )}
      >
        {isSending ? (
          <div className="flex h-full w-full items-center justify-center gap-3 px-4 text-media-overlay-foreground">
            {progress !== undefined ? (
              <UploadProgressRing progress={progress} />
            ) : (
              <Film className="h-6 w-6 opacity-80" aria-hidden="true" />
            )}
            <span className="truncate text-xs font-medium">{label}</span>
          </div>
        ) : showError ? (
          <div
            data-slot="video-player-error"
            className="flex h-full w-full flex-col items-center justify-center gap-2.5 border-b border-destructive/30 bg-destructive-soft/85 px-4 text-center text-destructive-soft-foreground"
          >
            <AlertCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold">Video could not be played</p>
              <p className="truncate text-[11px] opacity-90">{label}</p>
            </div>
            {fileUrl && (
              <a
                href={fileUrl}
                download={label}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-destructive/35 bg-background/85 px-3 text-xs font-medium text-destructive-soft-foreground transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-8"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download {label}
              </a>
            )}
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              src={mediaSrc}
              preload="metadata"
              playsInline
              aria-label={label}
              onClick={() => {
                if (!hasStarted) {
                  togglePlay();
                } else if (controlsVisible) {
                  togglePlay();
                } else {
                  revealControls(true);
                }
              }}
              className={cn(
                "h-full w-full cursor-pointer object-contain",
                isFullscreen && "max-h-full max-w-full"
              )}
            />

            {!hasStarted && (
              <div
                data-slot="video-poster-overlay"
                className="pointer-events-none absolute inset-0"
              >
                {displayState.isDurationKnown && (
                  <span
                    data-slot="video-duration-badge"
                    className="absolute top-2.5 left-2.5 rounded-full bg-media-overlay-hover-bg px-2.5 py-0.5 text-xs font-semibold text-media-overlay-foreground tabular-nums backdrop-blur-xs"
                  >
                    {displayState.totalLabel}
                  </span>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlay();
                  }}
                  aria-label={`Play ${label}`}
                  className="pointer-events-auto absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-media-overlay-border bg-media-overlay-bg text-media-overlay-foreground shadow-lg backdrop-blur-xs transition-transform outline-none hover:scale-105 hover:bg-primary focus-visible:ring-2 focus-visible:ring-ring-inverse active:scale-95 motion-reduce:transition-none"
                >
                  <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
                </button>
              </div>
            )}

            {onOpenMedia && !isFullscreen && (
              <button
                type="button"
                aria-label={`Expand ${label} in media preview`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (videoRef.current && !videoRef.current.paused) {
                    videoRef.current.pause();
                  }
                  onOpenMedia({
                    mediaId,
                    triggerEl: e.currentTarget,
                  });
                }}
                className={cn(
                  "absolute top-2 right-2 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-media-overlay-bg text-media-overlay-foreground backdrop-blur-xs transition-opacity duration-150 outline-none hover:bg-media-overlay-hover-bg focus-visible:ring-2 focus-visible:ring-ring-inverse motion-reduce:transition-none md:h-9 md:w-9",
                  !hasStarted || shouldShowControls
                    ? "opacity-100"
                    : "pointer-events-none opacity-0"
                )}
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {isBuffering && (
              <div
                role="status"
                aria-label="Buffering video"
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-media-overlay-subtle-bg"
              >
                <Loader2
                  className="h-8 w-8 animate-spin text-media-overlay-foreground motion-reduce:animate-none"
                  aria-hidden="true"
                />
              </div>
            )}

            {hasStarted && (
              <div
                data-slot="video-controls"
                data-visible={shouldShowControls ? "true" : "false"}
                aria-hidden={!shouldShowControls || undefined}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "media-controls-gradient absolute inset-x-0 bottom-0 z-10 flex flex-col gap-1 px-2.5 pt-6 pb-2 text-media-overlay-foreground transition-opacity duration-150 motion-reduce:transition-none",
                  shouldShowControls
                    ? "pointer-events-auto opacity-100"
                    : "pointer-events-none opacity-0"
                )}
              >
                <MediaSeekBar
                  value={displayState.isDurationKnown ? currentTime : 0}
                  max={displayState.isDurationKnown ? displayState.duration : 1}
                  progressPercent={displayState.progressPercent}
                  bufferedPercent={bufferedPercent}
                  ariaLabel={`Seek ${label}`}
                  ariaValueText={
                    displayState.totalLabel
                      ? `${displayState.elapsedLabel} of ${displayState.totalLabel}`
                      : `Elapsed ${displayState.elapsedLabel}`
                  }
                  disabled={!displayState.isDurationKnown}
                  step={5}
                  variant="video"
                  onScrubStart={() => {
                    setIsScrubbing(true);
                    isScrubbingRef.current = true;
                    revealControls(false);
                  }}
                  onScrubEnd={() => {
                    setIsScrubbing(false);
                    isScrubbingRef.current = false;
                    if (isPlayingRef.current) scheduleAutoHide();
                  }}
                  onChange={handleSeek}
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={isPlaying ? `Pause ${label}` : `Play ${label}`}
                      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-media-overlay-foreground transition-colors outline-none hover:bg-media-overlay-pill-hover focus-visible:ring-2 focus-visible:ring-ring-inverse motion-reduce:transition-none md:h-9 md:w-9"
                    >
                      {isPlaying ? (
                        <Pause className="h-4.5 w-4.5" aria-hidden="true" />
                      ) : (
                        <Play className="ml-0.5 h-4.5 w-4.5" aria-hidden="true" />
                      )}
                    </button>

                    <span
                      data-slot="video-time-display"
                      className="px-1 text-xs font-medium text-media-overlay-foreground tabular-nums"
                    >
                      {displayState.timeDisplay}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={isMuted ? `Unmute ${label}` : `Mute ${label}`}
                      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-media-overlay-foreground transition-colors outline-none hover:bg-media-overlay-pill-hover focus-visible:ring-2 focus-visible:ring-ring-inverse motion-reduce:transition-none md:h-9 md:w-9"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>

                    <div className="hidden w-16 items-center md:flex">
                      <MediaSeekBar
                        value={isMuted ? 0 : volume}
                        max={1}
                        progressPercent={(isMuted ? 0 : volume) * 100}
                        ariaLabel="Volume"
                        ariaValueText={`${Math.round((isMuted ? 0 : volume) * 100)}%`}
                        step={0.1}
                        variant="video"
                        onChange={handleVolumeChange}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => void toggleFullscreen()}
                      aria-label={
                        isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                      }
                      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-media-overlay-foreground transition-colors outline-none hover:bg-media-overlay-pill-hover focus-visible:ring-2 focus-visible:ring-ring-inverse motion-reduce:transition-none md:h-9 md:w-9"
                    >
                      {isFullscreen ? (
                        <Minimize className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Maximize className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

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
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-7 md:min-w-7"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}

export default VideoPlayerCard;
