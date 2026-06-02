import { FileText, Film, Music, X } from "lucide-react";
import {
  formatFileSize,
  type PendingAttachment,
} from "@/lib/attachment-utils";

type PendingAttachmentsProps = {
  items: PendingAttachment[];
  onRemove: (id: string) => void;
};

export function PendingAttachments({ items, onRemove }: PendingAttachmentsProps) {
  if (items.length === 0) return null;

  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {items.map((item) => (
        <div
          key={item.id}
          className="group relative shrink-0 overflow-hidden rounded-xl border border-border/60 bg-muted/40 shadow-sm"
        >
          {item.kind === "image" && item.previewUrl ? (
            <img
              src={item.previewUrl}
              alt={item.file.name}
              className="h-24 w-24 object-cover"
            />
          ) : item.kind === "video" && item.previewUrl ? (
            <div className="relative h-24 w-32">
              <video
                src={item.previewUrl}
                className="h-full w-full object-cover"
                muted
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                <Film className="h-6 w-6 text-white" />
              </div>
            </div>
          ) : (
            <div className="flex h-24 w-40 flex-col justify-center gap-1 px-3">
              <FileIcon kind={item.kind} />
              <p className="truncate text-xs font-medium">{item.file.name}</p>
              <p className="text-[10px] text-muted-foreground">
                {formatFileSize(item.file.size)}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => onRemove(item.id)}
            className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white shadow-sm"
            aria-label="Remove attachment"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function FileIcon({ kind }: { kind: PendingAttachment["kind"] }) {
  if (kind === "audio") return <Music className="h-5 w-5 text-primary" />;
  if (kind === "video") return <Film className="h-5 w-5 text-primary" />;
  return <FileText className="h-5 w-5 text-primary" />;
}
