import { cn } from "@/lib/utils";

interface MailHeroIllustrationProps {
  variant?: "inbox" | "sent";
  compact?: boolean;
  className?: string;
}

/**
 * Pure design-token SVG illustration for email-confirmation and reset-sent screens.
 * Respects `prefers-reduced-motion: reduce` for both float and pulse beacon.
 */
export function MailHeroIllustration({
  variant = "inbox",
  compact = false,
  className,
}: MailHeroIllustrationProps) {
  const isSent = variant === "sent";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative mx-auto flex items-center justify-center rounded-full border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] shadow-xs",
        compact ? "h-16 w-16 sm:h-18 sm:w-18" : "h-20 w-20 sm:h-24 sm:w-24",
        className
      )}
    >
      <div className="hero-mail-float relative flex items-center justify-center">
        <svg
          viewBox="0 0 88 76"
          className={cn(
            "overflow-visible",
            compact ? "h-11 w-12 sm:h-12 sm:w-14" : "h-13 w-15 sm:h-16 sm:w-18"
          )}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Emerging letter card inside open envelope */}
          <rect
            x="16"
            y="8"
            width="56"
            height="42"
            rx="7"
            fill="var(--card)"
            stroke="var(--bubble-sent-border)"
            strokeWidth="2"
          />
          <line
            x1="26"
            y1="20"
            x2="52"
            y2="20"
            stroke="var(--primary-text)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <line
            x1="26"
            y1="28"
            x2="60"
            y2="28"
            stroke="var(--input-border)"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Envelope back pocket */}
          <path
            d="M10 29C10 25.686 12.686 23 16 23H72C75.314 23 78 25.686 78 29V58C78 62.418 74.418 66 70 66H18C13.582 66 10 62.418 10 58V29Z"
            fill="var(--card)"
            stroke="var(--primary-text)"
            strokeWidth="2.2"
          />

          {/* Envelope inner diagonal folds */}
          <path
            d="M12 27L41.4 47.4C42.97 48.49 45.03 48.49 46.6 47.4L76 27"
            stroke="var(--primary-text)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14 63L33 44M74 63L55 44"
            stroke="var(--bubble-sent-border)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Subtle status beacon (check for sent reset, crimson dot for inbox pending) */}
      <span
        className={cn(
          "absolute right-1.5 bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-card shadow-xs",
          isSent
            ? "bg-success text-card"
            : "bg-primary text-primary-foreground"
        )}
      >
        {!isSent && (
          <span className="absolute inset-0 animate-ping rounded-full bg-primary/45 motion-reduce:animate-none" />
        )}
        {isSent ? (
          <svg
            viewBox="0 0 16 16"
            className="h-3.5 w-3.5"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M3.5 8.5L6.5 11.5L12.5 5"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <span className="relative h-2 w-2 rounded-full bg-primary-foreground" />
        )}
      </span>
    </div>
  );
}
export default MailHeroIllustration;
