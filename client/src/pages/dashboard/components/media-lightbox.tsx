import { useEffect, useRef, useState, type RefObject } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useModalFocusTrap } from "@/hooks/use-focus-trap";
import { formatFileSize } from "@/lib/attachment-utils";
import {
  registerActiveMedia,
  releaseActiveMedia,
} from "@/lib/media-playback-controller";
import type { LightboxMediaItem } from "@/lib/message-stream-utils";

type MediaLightboxProps = {
  items: LightboxMediaItem[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
};

/**
 * Full-screen lazy-loaded media viewer with keyboard navigation (Esc, Left,
 * Right arrows), strict focus trapping, and focus restoration to the opener.
 */
export function MediaLightbox({
  items,
  activeIndex,
  onChangeIndex,
  onClose,
  restoreFocusRef,
}: MediaLightboxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [failedMediaId, setFailedMediaId] = useState<string | null>(null);
  const isOpen = items.length > 0 && activeIndex >= 0 && activeIndex < items.length;
  const current = isOpen ? items[activeIndex] : null;
  const hasMultiple = items.length > 1;

  useModalFocusTrap({
    active: isOpen,
    containerRef,
    restoreFocusRef,
    onClose,
  });

  useEffect(() => {
    if (!isOpen || !hasMultiple) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.target instanceof HTMLVideoElement) return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onChangeIndex((activeIndex - 1 + items.length) % items.length);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onChangeIndex((activeIndex + 1) % items.length);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, hasMultiple, activeIndex, items.length, onChangeIndex]);

  if (!current) return null;

  const handlePrev = () => {
    onChangeIndex((activeIndex - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    onChangeIndex((activeIndex + 1) % items.length);
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Media preview: ${current.name}`}
      tabIndex={-1}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-(--z-lightbox) flex flex-col bg-lightbox-scrim text-media-overlay-foreground backdrop-blur-xs outline-none"
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          {hasMultiple && (
            <span className="rounded-full bg-media-overlay-pill-hover px-2.5 py-1 text-xs font-semibold tabular-nums">
              {activeIndex + 1} / {items.length}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-media-overlay-foreground">
              {current.name}
            </p>
            {current.size ? (
              <p className="text-[11px] text-media-overlay-muted tabular-nums">
                {formatFileSize(current.size)}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            asChild
            className="h-9 w-9 rounded-full text-media-overlay-foreground hover:bg-media-overlay-pill-hover hover:text-media-overlay-foreground focus-visible:ring-2 focus-visible:ring-ring-inverse"
          >
            <a
              href={current.url}
              download={current.name}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Download ${current.name}`}
            >
              <Download className="h-4.5 w-4.5" aria-hidden="true" />
            </a>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close media preview"
            className="h-9 w-9 rounded-full text-media-overlay-foreground hover:bg-media-overlay-pill-hover hover:text-media-overlay-foreground focus-visible:ring-2 focus-visible:ring-ring-inverse"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
        className="relative flex min-h-0 flex-1 items-center justify-center p-4 sm:px-16"
      >
        {hasMultiple && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handlePrev}
            aria-label="Previous media"
            className="absolute left-3 z-10 h-11 w-11 rounded-full bg-media-overlay-bg text-media-overlay-foreground backdrop-blur-xs hover:bg-media-overlay-hover-bg hover:text-media-overlay-foreground focus-visible:ring-2 focus-visible:ring-ring-inverse"
          >
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </Button>
        )}

        {current && failedMediaId === current.id ? (
          <div
            data-slot="lightbox-media-error"
            className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-media-overlay-border bg-media-overlay-bg px-6 py-8 text-center text-media-overlay-foreground backdrop-blur-md"
          >
            <AlertCircle className="h-7 w-7 text-media-overlay-foreground" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                {current.kind === "video"
                  ? "Video could not be played"
                  : "Image could not be loaded"}
              </p>
              <p className="truncate text-xs text-media-overlay-muted">
                {current.name}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              asChild
              className="border-media-overlay-border bg-media-overlay-pill-hover text-media-overlay-foreground hover:bg-media-overlay-hover-bg"
            >
              <a
                href={current.url}
                download={current.name}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Download file
              </a>
            </Button>
          </div>
        ) : current.kind === "video" ? (
          <video
            key={current.id}
            src={current.url}
            controls
            autoPlay
            playsInline
            onError={() => setFailedMediaId(current.id)}
            onPlay={(e) => {
              const video = e.currentTarget;
              registerActiveMedia(`lightbox-${current.id}`, () => {
                video.pause();
              });
            }}
            onPause={() => releaseActiveMedia(`lightbox-${current.id}`)}
            onEnded={() => releaseActiveMedia(`lightbox-${current.id}`)}
            className="max-h-[calc(100dvh-7rem)] max-w-full rounded-xl bg-media-stage shadow-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring-inverse"
          />
        ) : (
          <img
            key={current.id}
            src={current.url}
            alt={current.name}
            onError={() => setFailedMediaId(current.id)}
            className="max-h-[calc(100dvh-7rem)] max-w-full rounded-xl object-contain shadow-2xl select-none"
          />
        )}

        {hasMultiple && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleNext}
            aria-label="Next media"
            className="absolute right-3 z-10 h-11 w-11 rounded-full bg-media-overlay-bg text-media-overlay-foreground backdrop-blur-xs hover:bg-media-overlay-hover-bg hover:text-media-overlay-foreground focus-visible:ring-2 focus-visible:ring-ring-inverse"
          >
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}

export default MediaLightbox;
