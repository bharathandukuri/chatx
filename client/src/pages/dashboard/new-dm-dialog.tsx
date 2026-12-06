import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, UserRoundSearch } from "lucide-react";
import { getChatPath } from "@/lib/chat-routes";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useSearchUsersInfinite } from "@/api/hooks/user";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  USER_SEARCH_MIN_LENGTH,
  getNextKeyboardIndex,
} from "@/lib/dialog-utils";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat";
import { UserAvatar } from "@/components/UserAvatar";
import type { User } from "@/types/user";

type NewDmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const SEARCH_DEBOUNCE_MS = 250;

function SearchSkeletonRows() {
  return (
    <div className="space-y-1.5" aria-busy="true" aria-label="Searching users">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5"
        >
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-32 rounded-md" />
            <Skeleton className="h-3 w-24 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NewDmDialog({ open, onOpenChange }: NewDmDialogProps) {
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [startingUserId, setStartingUserId] = useState<string | null>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const navigate = useNavigate();
  const startDm = useChatStore((state) => state.startDm);

  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const trimmedSearch = search.trim();
  const trimmedDebounced = debouncedSearch.trim();
  const hasMinQuery = trimmedSearch.length >= USER_SEARCH_MIN_LENGTH;
  const activeQuery =
    hasMinQuery && trimmedDebounced.length >= USER_SEARCH_MIN_LENGTH
      ? trimmedDebounced
      : "";
  const isDebouncing = hasMinQuery && trimmedSearch !== trimmedDebounced;

  const {
    data,
    isFetching,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useSearchUsersInfinite(activeQuery);

  const users = useMemo(
    () =>
      activeQuery
        ? data?.pages.flatMap((page) => page.data?.users ?? []) ?? []
        : [],
    [activeQuery, data]
  );

  const boundedActiveIndex =
    users.length > 0
      ? Math.min(Math.max(activeIndex, 0), users.length - 1)
      : -1;

  const resetAndClose = () => {
    setSearch("");
    setActiveIndex(0);
    setStartingUserId(null);
    onOpenChange(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (startingUserId) return;
      resetAndClose();
      return;
    }
    onOpenChange(true);
  };

  const handleSelect = async (user: User) => {
    if (startingUserId) return;
    setStartingUserId(user._id);
    try {
      const conversation = await startDm(user._id);
      if (conversation) {
        resetAndClose();
        navigate(getChatPath(conversation._id));
      }
    } finally {
      setStartingUserId(null);
    }
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (users.length === 0) return;
    if (
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      event.preventDefault();
      const nextIndex = getNextKeyboardIndex(
        boundedActiveIndex,
        users.length,
        event.key
      );
      setActiveIndex(nextIndex);
      optionRefs.current[nextIndex]?.scrollIntoView({ block: "nearest" });
      return;
    }

    if (event.key === "Enter" && boundedActiveIndex >= 0) {
      const highlighted = users[boundedActiveIndex];
      if (highlighted) {
        event.preventDefault();
        void handleSelect(highlighted);
      }
    }
  };

  const showLoadingSkeleton =
    hasMinQuery && (isDebouncing || (isFetching && users.length === 0));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[90dvh] max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border/80 px-5 py-4 sm:px-6 sm:py-5">
          <DialogTitle>New chat</DialogTitle>
          <DialogDescription>
            Find someone by name or username to start a direct message.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          <div className="space-y-2">
            <Label htmlFor="dm-search">Find someone</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="dm-search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search by name or @username"
                className="pl-9"
                autoFocus
                aria-controls="dm-search-results"
                aria-activedescendant={
                  boundedActiveIndex >= 0 && users[boundedActiveIndex]
                    ? `dm-option-${users[boundedActiveIndex]._id}`
                    : undefined
                }
              />
            </div>
          </div>

          <div
            id="dm-search-results"
            role="listbox"
            aria-label="Matching users"
            className="max-h-72 min-h-44 overflow-y-auto rounded-2xl border border-border/80 bg-card"
          >
            <div className="p-2">
              {!hasMinQuery ? (
                <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                  <UserRoundSearch className="size-8 text-muted-foreground/60" />
                  <p className="text-sm text-muted-foreground">
                    Type at least {USER_SEARCH_MIN_LENGTH} characters to find
                    people.
                  </p>
                </div>
              ) : showLoadingSkeleton ? (
                <SearchSkeletonRows />
              ) : isError ? (
                <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
                  <p className="text-sm text-destructive-soft-foreground">
                    Could not search users right now.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => refetch()}
                  >
                    Try again
                  </Button>
                </div>
              ) : users.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No users found
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    No accounts matched &ldquo;{trimmedSearch}&rdquo;.
                  </p>
                </div>
              ) : (
                users.map((user, index) => {
                  const isHighlighted = index === boundedActiveIndex;
                  const isStarting = startingUserId === user._id;
                  return (
                    <button
                      key={user._id}
                      ref={(el) => {
                        optionRefs.current[index] = el;
                      }}
                      id={`dm-option-${user._id}`}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      disabled={Boolean(startingUserId)}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => handleSelect(user)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                        isHighlighted
                          ? "bg-row-selected text-foreground"
                          : "hover:bg-row-hover"
                      )}
                    >
                      <UserAvatar user={user} size="lg" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {user.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {user.username ? `@${user.username}` : user.email}
                        </p>
                      </div>
                      {isStarting && (
                        <Spinner className="size-4 shrink-0 text-primary" />
                      )}
                    </button>
                  );
                })
              )}

              {hasNextPage && !showLoadingSkeleton && (
                <div className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    disabled={isFetchingNextPage}
                    onClick={() => fetchNextPage()}
                  >
                    {isFetchingNextPage ? "Loading..." : "Load more"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
