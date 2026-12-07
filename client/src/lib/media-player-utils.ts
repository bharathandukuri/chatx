export const PLAYBACK_SPEEDS = [1, 1.5, 2] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export interface TimeRangesLike {
  length: number;
  start(index: number): number;
  end(index: number): number;
}

export interface MediaDurationProbeTarget {
  duration: number;
  currentTime: number;
  addEventListener: (
    type: string,
    listener: () => void,
    options?: { once?: boolean }
  ) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export type DisplayDurationState = {
  duration: number;
  isDurationKnown: boolean;
  elapsedLabel: string;
  totalLabel: string | null;
  timeDisplay: string;
  progressPercent: number;
};

export function isFiniteMediaDuration(duration: number): boolean {
  return Number.isFinite(duration) && duration > 0;
}

/**
 * Formats media timestamps as `m:ss` (under 1 hour) or `h:mm:ss`,
 * clamping negative or non-finite inputs safely to `0:00`.
 */
export function formatMediaTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }

  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  }
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

export function getNextPlaybackRate(current: number): PlaybackSpeed {
  const idx = PLAYBACK_SPEEDS.findIndex(
    (speed) => Math.abs(speed - current) < 0.01
  );
  if (idx === -1) return 1.5;
  return PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
}

export function clampSeekTime(targetSeconds: number, duration: number): number {
  if (!Number.isFinite(targetSeconds) || targetSeconds <= 0) {
    return 0;
  }
  if (!isFiniteMediaDuration(duration)) {
    return targetSeconds;
  }
  return Math.min(duration, targetSeconds);
}

export function stepSeekTime(
  currentTime: number,
  deltaSeconds: number,
  duration: number
): number {
  const safeCurrent =
    Number.isFinite(currentTime) && currentTime > 0 ? currentTime : 0;
  return clampSeekTime(safeCurrent + deltaSeconds, duration);
}

export function getSeekTimeFromFraction(
  fraction: number,
  duration: number
): number {
  if (!isFiniteMediaDuration(duration) || !Number.isFinite(fraction)) {
    return 0;
  }
  const clampedFraction = Math.max(0, Math.min(1, fraction));
  return clampedFraction * duration;
}

export function computeMediaProgressPercent(
  currentTime: number,
  duration: number
): number {
  if (
    !isFiniteMediaDuration(duration) ||
    !Number.isFinite(currentTime) ||
    currentTime <= 0
  ) {
    return 0;
  }
  return Math.max(0, Math.min(100, (currentTime / duration) * 100));
}

export function computeBufferedPercent(
  buffered: TimeRangesLike | null | undefined,
  currentTime: number,
  duration: number
): number {
  if (!buffered || buffered.length === 0 || !isFiniteMediaDuration(duration)) {
    return 0;
  }

  const safeTime = Number.isFinite(currentTime) && currentTime >= 0 ? currentTime : 0;
  let maxEnd = 0;

  for (let i = 0; i < buffered.length; i += 1) {
    const start = buffered.start(i);
    const end = buffered.end(i);
    if (safeTime >= start - 0.5 && safeTime <= end) {
      return Math.max(0, Math.min(100, (end / duration) * 100));
    }
    if (end > maxEnd) {
      maxEnd = end;
    }
  }

  return Math.max(0, Math.min(100, (maxEnd / duration) * 100));
}

/**
 * Resolves elapsed/total labels cleanly, handling the Chrome recorded
 * webm/ogg `Infinity` duration quirk by showing elapsed time only until
 * a finite duration becomes known.
 */
export function resolveDisplayDurationState({
  currentTime,
  rawDuration,
  fallbackDuration = 0,
}: {
  currentTime: number;
  rawDuration: number;
  fallbackDuration?: number;
}): DisplayDurationState {
  const safeCurrent =
    Number.isFinite(currentTime) && currentTime > 0 ? currentTime : 0;
  const knownDuration = isFiniteMediaDuration(rawDuration)
    ? rawDuration
    : isFiniteMediaDuration(fallbackDuration)
      ? fallbackDuration
      : 0;

  const isDurationKnown = knownDuration > 0;
  const elapsedLabel = formatMediaTime(safeCurrent);
  const totalLabel = isDurationKnown ? formatMediaTime(knownDuration) : null;

  return {
    duration: knownDuration,
    isDurationKnown,
    elapsedLabel,
    totalLabel,
    timeDisplay: totalLabel ? `${elapsedLabel} / ${totalLabel}` : elapsedLabel,
    progressPercent: computeMediaProgressPercent(safeCurrent, knownDuration),
  };
}

/**
 * Works around Chrome reporting `duration === Infinity` on recorded webm/ogg
 * streams cleanly: seeks temporarily to force duration calculation, waits for
 * `durationchange` / `timeupdate`, and resets playback cursor back to `0`.
 * Returns a cleanup callback.
 */
export function probeInfinityMediaDuration(
  media: MediaDurationProbeTarget,
  onResolved: (duration: number) => void,
  timeoutMs = 1500
): () => void {
  if (isFiniteMediaDuration(media.duration)) {
    onResolved(media.duration);
    return () => {};
  }

  if (media.duration !== Number.POSITIVE_INFINITY) {
    return () => {};
  }

  let finished = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (finished) return;
    finished = true;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    media.removeEventListener("durationchange", handleCheck);
    media.removeEventListener("timeupdate", handleCheck);
  };

  const handleCheck = () => {
    if (finished) return;
    if (isFiniteMediaDuration(media.duration)) {
      const resolved = media.duration;
      cleanup();
      try {
        media.currentTime = 0;
      } catch {
        // Ignore non-seekable streams
      }
      onResolved(resolved);
    }
  };

  media.addEventListener("durationchange", handleCheck);
  media.addEventListener("timeupdate", handleCheck);
  timer = setTimeout(() => {
    cleanup();
  }, timeoutMs);

  try {
    media.currentTime = 1e101;
  } catch {
    cleanup();
  }

  return cleanup;
}
