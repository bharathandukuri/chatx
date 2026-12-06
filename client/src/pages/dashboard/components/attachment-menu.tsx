import { useEffect, useRef } from "react";
import { FileText, Image as ImageIcon, Music, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ComposerAttachmentCategory } from "@/lib/attachment-validation";

type AttachmentMenuProps = {
  isOpen: boolean;
  disabled?: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (type: ComposerAttachmentCategory) => void;
};

const MENU_ITEMS: ReadonlyArray<{
  type: ComposerAttachmentCategory;
  label: string;
  Icon: typeof ImageIcon;
}> = [
  { type: "media", label: "Photo or video", Icon: ImageIcon },
  { type: "audio", label: "Audio", Icon: Music },
  { type: "document", label: "Document", Icon: FileText },
];

export function AttachmentMenu({
  isOpen,
  disabled = false,
  onToggle,
  onClose,
  onSelect,
}: AttachmentMenuProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const firstItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => firstItemRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen, onClose]);

  return (
    <div className="relative">
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-(--z-popover)"
            aria-hidden="true"
            onClick={onClose}
          />
          <div
            role="menu"
            aria-label="Choose attachment type"
            data-slot="composer-attachment-menu"
            className="absolute bottom-13 left-0 z-(--z-popover) flex w-52 animate-in flex-col gap-0.5 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg zoom-in-95 fade-in motion-reduce:animate-none"
          >
            {MENU_ITEMS.map(({ type, label, Icon }, idx) => (
              <button
                key={type}
                ref={idx === 0 ? firstItemRef : undefined}
                type="button"
                role="menuitem"
                onClick={() => onSelect(type)}
                className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 text-left text-sm font-medium text-foreground transition-colors outline-none hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:min-h-9"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary-text">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <Button
        ref={triggerRef}
        type="button"
        variant={isOpen ? "secondary" : "outline"}
        size="icon"
        aria-label="Attach file"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="h-11 w-11 shrink-0 rounded-full border-border bg-background text-foreground hover:bg-row-hover"
        onClick={onToggle}
        disabled={disabled}
      >
        <Paperclip className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
