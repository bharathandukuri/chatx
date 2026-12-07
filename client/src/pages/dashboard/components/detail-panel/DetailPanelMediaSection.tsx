import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Paperclip,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useConversationMedia } from "@/hooks/use-conversation-media";
import { formatFileSize, getAttachmentKind, getFileUrl } from "@/lib/attachment-utils";
import { toLightboxMediaItem } from "@/lib/detail-panel-utils";
import type { ConversationMediaItem } from "@/api/methods/messages";
import type { LightboxMediaItem } from "@/lib/message-stream-utils";

const LazyMediaLightbox = lazy(
  () => import("@/pages/dashboard/components/media-lightbox")
);

type DetailPanelMediaSectionProps = {
  conversationId: string;
  lastMessageId?: string;
  enabled?: boolean;
};

function renderFileIcon(mime?: string, name?: string) {
  const lower = (name || mime || "").toLowerCase();
  if (lower.includes("zip") || lower.endsWith(".zip")) {
    return <FileArchive className="size-4" />;
  }
  if (
    lower.includes("sheet") ||
    lower.includes("excel") ||
    lower.endsWith(".csv") ||
    lower.endsWith(".xls") ||
    lower.endsWith(".xlsx")
  ) {
    return <FileSpreadsheet className="size-4" />;
  }
  return <FileText className="size-4" />;
}

function MediaGridSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {Array.from({ length: 6 }).map((_, index) => (
        <Skeleton key={index} className="aspect-square w-full rounded-lg" />
      ))}
    </div>
  );
}

function MediaTile({
  item,
  onClick,
}: {
  item: ConversationMediaItem;
  onClick: () => void;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const resolvedUrl = getFileUrl(item.file.url);
  const kind = getAttachmentKind(item.file.type, item.file.url);
  const isVideo = kind === "video";
  const label = item.file.name || (isVideo ? "Shared video" : "Shared image");
  const isBroken = !resolvedUrl || failedUrl === resolvedUrl;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Open ${label}`}
      className="group relative aspect-square w-full overflow-hidden rounded-lg border border-border/70 bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      {!isBroken ? (
        isVideo ? (
          <>
            <video
              src={resolvedUrl}
              preload="metadata"
              muted
              playsInline
              onError={() => setFailedUrl(resolvedUrl)}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"
            />
            <span className="absolute inset-0 flex items-center justify-center bg-scrim/60">
              <span className="flex size-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm">
                <Play className="ml-0.5 size-3.5 fill-current" />
              </span>
            </span>
          </>
        ) : (
          <img
            src={resolvedUrl}
            alt={label}
            loading="lazy"
            onError={() => setFailedUrl(resolvedUrl)}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"
          />
        )
      ) : (
        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
          {isVideo ? (
            <Film className="size-5" />
          ) : (
            <ImageIcon className="size-5" />
          )}
        </div>
      )}
    </button>
  );
}

function SharedFileRow({ item }: { item: ConversationMediaItem }) {
  const resolvedUrl = getFileUrl(item.file.url);
  const fileName = item.file.name || "Document";
  const sizeLabel = item.file.size ? formatFileSize(item.file.size) : null;
  const dateLabel = item.createdAt
    ? format(new Date(item.createdAt), "MMM d")
    : null;

  return (
    <a
      href={resolvedUrl || "#"}
      download={fileName}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-card px-2.5 py-2 transition-colors hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        {renderFileIcon(item.file.type, item.file.name)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-foreground">
          {fileName}
        </p>
        <p className="truncate text-[11px] text-muted-foreground">
          {[sizeLabel, dateLabel].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Download className="size-3.5 shrink-0 text-muted-foreground" />
    </a>
  );
}

export function DetailPanelMediaSection({
  conversationId,
  lastMessageId,
  enabled = true,
}: DetailPanelMediaSectionProps) {
  const queryClient = useQueryClient();
  const [viewAllMediaOpen, setViewAllMediaOpen] = useState(false);
  const [viewAllFilesOpen, setViewAllFilesOpen] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    items: LightboxMediaItem[];
    index: number;
    fromViewAll: boolean;
  } | null>(null);
  const restoreLightboxFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!conversationId || !lastMessageId) return;
    void queryClient.invalidateQueries({
      queryKey: ["conversation-media", conversationId],
    });
  }, [conversationId, lastMessageId, queryClient]);

  const previewMediaQuery = useConversationMedia(
    conversationId,
    "media",
    6,
    enabled
  );
  const allMediaQuery = useConversationMedia(
    conversationId,
    "media",
    24,
    enabled && (viewAllMediaOpen || Boolean(lightboxState?.fromViewAll))
  );
  const previewFilesQuery = useConversationMedia(
    conversationId,
    "files",
    4,
    enabled
  );
  const allFilesQuery = useConversationMedia(
    conversationId,
    "files",
    20,
    enabled && viewAllFilesOpen
  );

  const previewMediaItems = useMemo(
    () =>
      previewMediaQuery.data?.pages.flatMap((p) => p.data?.items ?? []) ?? [],
    [previewMediaQuery.data]
  );
  const allMediaItems = useMemo(
    () => allMediaQuery.data?.pages.flatMap((p) => p.data?.items ?? []) ?? [],
    [allMediaQuery.data]
  );
  const previewFileItems = useMemo(
    () =>
      previewFilesQuery.data?.pages.flatMap((p) => p.data?.items ?? []) ?? [],
    [previewFilesQuery.data]
  );
  const allFileItems = useMemo(
    () => allFilesQuery.data?.pages.flatMap((p) => p.data?.items ?? []) ?? [],
    [allFilesQuery.data]
  );

  const totalMediaCount =
    previewMediaQuery.data?.pages[0]?.data?.totalCount ??
    previewMediaItems.length;
  const totalFilesCount =
    previewFilesQuery.data?.pages[0]?.data?.totalCount ??
    previewFileItems.length;

  const openItemsInLightbox = (
    rawItems: ConversationMediaItem[],
    clickedIndex: number,
    fromViewAll: boolean = false
  ) => {
    const mapped = rawItems
      .map(toLightboxMediaItem)
      .filter((entry): entry is LightboxMediaItem => Boolean(entry));
    if (mapped.length === 0) return;

    restoreLightboxFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const targetItem = rawItems[clickedIndex];
    const mappedIndex = targetItem
      ? mapped.findIndex((entry) => entry.id === targetItem.mediaId)
      : 0;
    if (fromViewAll) {
      setViewAllMediaOpen(false);
    }
    setLightboxState({
      items: mapped,
      index: mappedIndex >= 0 ? mappedIndex : 0,
      fromViewAll,
    });
  };

  const closeLightbox = () => {
    const shouldReopenViewAll = Boolean(lightboxState?.fromViewAll);
    setLightboxState(null);
    if (shouldReopenViewAll) {
      setViewAllMediaOpen(true);
    }
  };

  return (
    <div className="space-y-5 border-b border-border/50 pb-5">
      <section className="space-y-2.5" aria-label="Shared media">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Shared media{totalMediaCount > 0 ? ` (${totalMediaCount})` : ""}
          </h3>
          {totalMediaCount > 0 && (
            <button
              type="button"
              onClick={() => setViewAllMediaOpen(true)}
              className="text-xs font-medium text-primary-text hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              View all
            </button>
          )}
        </div>

        {previewMediaQuery.isLoading ? (
          <MediaGridSkeleton />
        ) : previewMediaQuery.isError ? (
          <div className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-3 py-2.5">
            <span className="text-xs text-muted-foreground">
              Failed to load media
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => previewMediaQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : previewMediaItems.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-border/80 px-3 py-3 text-xs text-muted-foreground">
            <ImageIcon className="size-4 shrink-0 opacity-70" />
            <span>No shared photos or videos yet.</span>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {previewMediaItems.slice(0, 6).map((item, idx) => (
              <MediaTile
                key={item.mediaId}
                item={item}
                onClick={() => openItemsInLightbox(previewMediaItems, idx)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2.5" aria-label="Shared files">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Shared files{totalFilesCount > 0 ? ` (${totalFilesCount})` : ""}
          </h3>
          {totalFilesCount > 4 && (
            <button
              type="button"
              onClick={() => setViewAllFilesOpen(true)}
              className="text-xs font-medium text-primary-text hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              View all
            </button>
          )}
        </div>

        {previewFilesQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ) : previewFilesQuery.isError ? (
          <div className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-3 py-2.5">
            <span className="text-xs text-muted-foreground">
              Failed to load files
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => previewFilesQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : previewFileItems.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-border/80 px-3 py-3 text-xs text-muted-foreground">
            <Paperclip className="size-4 shrink-0 opacity-70" />
            <span>No shared files yet.</span>
          </div>
        ) : (
          <div className="space-y-1.5">
            {previewFileItems.slice(0, 4).map((item) => (
              <SharedFileRow key={item.mediaId} item={item} />
            ))}
          </div>
        )}
      </section>

      <Dialog open={viewAllMediaOpen} onOpenChange={setViewAllMediaOpen}>
        <DialogContent className="flex max-h-[85dvh] max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader className="border-b border-border/80 px-5 py-4">
            <DialogTitle>Shared media ({totalMediaCount})</DialogTitle>
            <DialogDescription>
              Photos and videos exchanged in this conversation.
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {allMediaQuery.isLoading ? (
              <MediaGridSkeleton />
            ) : allMediaQuery.isError ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <p className="text-sm text-destructive-soft-foreground">
                  Could not load shared media.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => allMediaQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {allMediaItems.map((item, idx) => (
                    <MediaTile
                      key={item.mediaId}
                      item={item}
                      onClick={() => openItemsInLightbox(allMediaItems, idx, true)}
                    />
                  ))}
                </div>

                {allMediaQuery.hasNextPage && (
                  <div className="flex justify-center pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={allMediaQuery.isFetchingNextPage}
                      onClick={() => allMediaQuery.fetchNextPage()}
                    >
                      {allMediaQuery.isFetchingNextPage && (
                        <Spinner className="mr-2 size-3.5" />
                      )}
                      {allMediaQuery.isFetchingNextPage
                        ? "Loading..."
                        : "Load more"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={viewAllFilesOpen} onOpenChange={setViewAllFilesOpen}>
        <DialogContent className="flex max-h-[85dvh] max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader className="border-b border-border/80 px-5 py-4">
            <DialogTitle>Shared files ({totalFilesCount})</DialogTitle>
            <DialogDescription>
              Documents and attachments shared in this conversation.
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {allFilesQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
              </div>
            ) : allFilesQuery.isError ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <p className="text-sm text-destructive-soft-foreground">
                  Could not load shared files.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => allFilesQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {allFileItems.map((item) => (
                  <SharedFileRow key={item.mediaId} item={item} />
                ))}

                {allFilesQuery.hasNextPage && (
                  <div className="flex justify-center pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={allFilesQuery.isFetchingNextPage}
                      onClick={() => allFilesQuery.fetchNextPage()}
                    >
                      {allFilesQuery.isFetchingNextPage && (
                        <Spinner className="mr-2 size-3.5" />
                      )}
                      {allFilesQuery.isFetchingNextPage
                        ? "Loading..."
                        : "Load more"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {lightboxState && (
        <Suspense fallback={null}>
          <LazyMediaLightbox
            items={lightboxState.items}
            activeIndex={lightboxState.index}
            onChangeIndex={(nextIdx) =>
              setLightboxState((prev) =>
                prev ? { ...prev, index: nextIdx } : null
              )
            }
            onClose={closeLightbox}
            restoreFocusRef={restoreLightboxFocusRef}
          />
        </Suspense>
      )}
    </div>
  );
}
