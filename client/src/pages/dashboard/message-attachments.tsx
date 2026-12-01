import { Download, FileText, Film, Music, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatFileSize, getAttachmentKind } from "@/lib/attachment-utils";
import { getFileUrl } from "@/lib/chat-utils";
import type { FileDetails } from "@/types/file-details";

type MessageAttachmentsProps = {
  attachments: FileDetails[];
  isOwn?: boolean;
  isSending?: boolean;
  progress?: number;
};

export function MessageAttachments({
  attachments,
  isOwn = false,
  isSending = false,
  progress,
}: MessageAttachmentsProps) {
  if (!attachments.length) return null;

  const images = attachments.filter(
    (a) => getAttachmentKind(a.type, a.url) === "image"
  );
  const others = attachments.filter(
    (a) => getAttachmentKind(a.type, a.url) !== "image"
  );

  return (
    <div className="space-y-1.5 p-1.5">
      {images.length > 0 && (
        <div
          className={cn(
            "grid gap-1 overflow-hidden rounded-xl",
            images.length === 1 ? "grid-cols-1" : "grid-cols-2"
          )}
        >
          {images.map((file, index) => {
            const fileUrl = getFileUrl(file.url);
            const title = file.size
              ? `${file.name ?? "Image"} (${formatFileSize(file.size)})`
              : file.name;
            if (!fileUrl) {
              return (
                <div
                  key={`${file.key ?? file.publicId ?? index}`}
                  title={title}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs",
                    isOwn
                      ? "bg-primary-foreground/10 text-primary-foreground/85"
                      : "bg-muted/60 text-muted-foreground"
                  )}
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="truncate">{file.name ?? "Image"}</span>
                </div>
              );
            }
            return (
              <a
                key={`${file.key ?? file.publicId ?? file.url}-${index}`}
                href={isSending ? undefined : fileUrl}
                target={isSending ? undefined : "_blank"}
                rel="noreferrer"
                title={title}
                className={cn(
                  "relative block overflow-hidden rounded-lg bg-black/5",
                  isSending ? "cursor-default" : "cursor-pointer"
                )}
              >
                <img
                  src={fileUrl}
                  alt={file.name ?? "Image"}
                  className={cn(
                    "w-full object-cover transition-transform",
                    !isSending && "hover:scale-[1.02]",
                    images.length === 1 ? "max-h-72" : "h-36"
                  )}
                />

                {isSending && progress !== undefined && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/40 backdrop-blur-[2px]">
                    <div className="flex flex-col items-center gap-1.5 rounded-full bg-background/80 px-3 py-1.5 shadow-sm">
                      <Loader2 className="h-4 w-4 animate-spin text-foreground" />
                      <span className="text-xs font-bold text-foreground">
                        {progress}%
                      </span>
                    </div>
                  </div>
                )}
              </a>
            );
          })}
        </div>
      )}

      {others.map((file, index) => {
        const kind = getAttachmentKind(file.type, file.url);
        const fileUrl = getFileUrl(file.url);
        return (
          <a
            key={`${file.key ?? file.publicId ?? file.url}-${index}`}
            href={isSending || !fileUrl ? undefined : fileUrl}
            target={isSending || !fileUrl ? undefined : "_blank"}
            rel="noreferrer"
            className={cn(
              "relative flex items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 transition-colors",
              isOwn
                ? "bg-primary-foreground/10 hover:bg-primary-foreground/15"
                : "bg-muted/60 hover:bg-muted",
              isSending || !fileUrl ? "cursor-default opacity-80" : "cursor-pointer"
            )}
          >
            {isSending && progress !== undefined && (
              <div
                className="absolute bottom-0 left-0 h-1 bg-primary/30 transition-all duration-300 ease-in-out"
                style={{ width: `${progress}%` }}
              />
            )}

            <div
              className={cn(
                "z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                isOwn ? "bg-primary-foreground/15" : "bg-background"
              )}
            >
              <KindIcon kind={kind} isOwn={isOwn} />
            </div>

            <div className="z-10 min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {file.name ?? "Attachment"}
              </p>
              {file.size ? (
                <p
                  className={cn(
                    "text-xs",
                    isOwn
                      ? "text-primary-foreground/70"
                      : "text-muted-foreground"
                  )}
                >
                  {formatFileSize(file.size)}
                </p>
              ) : null}
            </div>

            {!isSending && (
              <Download
                className={cn(
                  "z-10 h-4 w-4 shrink-0",
                  isOwn ? "text-primary-foreground/80" : "text-muted-foreground"
                )}
              />
            )}
          </a>
        );
      })}
    </div>
  );
}

function KindIcon({
  kind,
  isOwn,
}: {
  kind: ReturnType<typeof getAttachmentKind>;
  isOwn: boolean;
}) {
  const className = cn(
    "h-5 w-5",
    isOwn ? "text-primary-foreground" : "text-primary"
  );
  if (kind === "video") return <Film className={className} />;
  if (kind === "audio") return <Music className={className} />;
  return <FileText className={className} />;
}
