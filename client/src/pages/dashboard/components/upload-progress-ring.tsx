/**
 * Circular SVG upload indicator displayed inside attachment tiles while a send is in progress.
 */
export function UploadProgressRing({ progress = 0 }: { progress?: number }) {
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
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-media-overlay-bg text-media-overlay-foreground shadow-sm backdrop-blur-xs"
    >
      <svg className="h-9 w-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          className="text-media-overlay-track"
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
          className="text-media-overlay-foreground transition-[stroke-dashoffset] duration-150 motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute text-[9px] font-bold tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}
