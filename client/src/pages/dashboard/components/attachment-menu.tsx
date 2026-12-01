import { FileText, Image as ImageIcon, Music, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ComposerAttachmentType } from "@/hooks/use-chat-composer";

type AttachmentMenuProps = {
  isOpen: boolean;
  disabled?: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (type: ComposerAttachmentType) => void;
};

export function AttachmentMenu({
  isOpen,
  disabled = false,
  onToggle,
  onClose,
  onSelect,
}: AttachmentMenuProps) {
  return (
    <div className="relative">
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={onClose} />
          <div className="absolute bottom-14 left-0 z-50 flex w-48 animate-in flex-col gap-1 rounded-xl border border-border bg-popover p-2 shadow-lg zoom-in-95 fade-in">
            <button
              type="button"
              onClick={() => onSelect("document")}
              className="flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors hover:bg-muted"
            >
              <FileText className="h-4 w-4 text-purple-500" />
              Document
            </button>
            <button
              type="button"
              onClick={() => onSelect("media")}
              className="flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors hover:bg-muted"
            >
              <ImageIcon className="h-4 w-4 text-blue-500" />
              Images & Videos
            </button>
            <button
              type="button"
              onClick={() => onSelect("audio")}
              className="flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors hover:bg-muted"
            >
              <Music className="h-4 w-4 text-emerald-500" />
              Audio
            </button>
          </div>
        </>
      )}

      <Button
        type="button"
        variant={isOpen ? "secondary" : "outline"}
        size="icon"
        className="h-11 w-11 shrink-0 rounded-full"
        onClick={onToggle}
        disabled={disabled}
      >
        <Paperclip className="h-4 w-4" />
      </Button>
    </div>
  );
}
