import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

type MediaSeekBarProps = {
  value: number;
  max: number;
  progressPercent: number;
  bufferedPercent?: number;
  ariaLabel: string;
  ariaValueText: string;
  disabled?: boolean;
  step?: number;
  variant?: "audio" | "video";
  className?: string;
  onChange: (nextValue: number) => void;
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
};

/**
 * Accessible token-styled draggable slider (`role="slider"`) supporting
 * pointer scrubbing, Left/Right/Up/Down 5s steps (or custom `step`), Home/End,
 * and an optional buffered range fill behind the progress bar.
 */
export function MediaSeekBar({
  value,
  max,
  progressPercent,
  bufferedPercent = 0,
  ariaLabel,
  ariaValueText,
  disabled = false,
  step = 5,
  variant = "audio",
  className,
  onChange,
  onScrubStart,
  onScrubEnd,
}: MediaSeekBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const safeMax = Number.isFinite(max) && max > 0 ? max : 1;
  const safeVal = Number.isFinite(value)
    ? Math.max(0, Math.min(safeMax, value))
    : 0;
  const clampedProgress = Math.max(0, Math.min(100, progressPercent));
  const clampedBuffered = Math.max(
    clampedProgress,
    Math.min(100, bufferedPercent)
  );

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el || disabled) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onChange(fraction * safeMax);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    event.stopPropagation();
    setDragging(true);
    onScrubStart?.();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events where pointer capture is unavailable
    }
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || disabled) return;
    event.stopPropagation();
    updateFromClientX(event.clientX);
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    event.stopPropagation();
    setDragging(false);
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // noop
    }
    onScrubEnd?.();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    let nextValue: number | null = null;

    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown":
        nextValue = Math.max(0, safeVal - step);
        break;
      case "ArrowRight":
      case "ArrowUp":
        nextValue = Math.min(safeMax, safeVal + step);
        break;
      case "Home":
        nextValue = 0;
        break;
      case "End":
        nextValue = safeMax;
        break;
      default:
        break;
    }

    if (nextValue !== null) {
      event.preventDefault();
      event.stopPropagation();
      onChange(nextValue);
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={Number(safeMax.toFixed(2))}
      aria-valuenow={Number(safeVal.toFixed(2))}
      aria-valuetext={ariaValueText}
      aria-disabled={disabled || undefined}
      data-no-longpress="true"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
      className={cn(
        "group/slider relative flex min-h-11 w-full touch-none items-center rounded-full outline-none select-none focus-visible:ring-2 md:min-h-6",
        variant === "video"
          ? "focus-visible:ring-white"
          : "focus-visible:ring-ring",
        disabled ? "cursor-default opacity-50" : "cursor-pointer",
        className
      )}
    >
      <div
        className={cn(
          "relative h-1.5 w-full overflow-hidden rounded-full transition-[height] duration-150 motion-reduce:transition-none",
          variant === "video" ? "bg-white/25" : "bg-foreground/15",
          !disabled && "group-hover/slider:h-2"
        )}
      >
        {bufferedPercent > 0 && (
          <div
            aria-hidden="true"
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              variant === "video" ? "bg-white/45" : "bg-primary/25"
            )}
            style={{ width: `${clampedBuffered}%` }}
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 rounded-full bg-primary"
          style={{ width: `${clampedProgress}%` }}
        />
      </div>

      {!disabled && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-xs transition-transform duration-150 motion-reduce:transition-none",
            variant === "video"
              ? "bg-white ring-2 ring-primary"
              : "bg-primary ring-2 ring-background",
            dragging ? "scale-115" : "scale-100 group-hover/slider:scale-110"
          )}
          style={{ left: `${clampedProgress}%` }}
        />
      )}
    </div>
  );
}
