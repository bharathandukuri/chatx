import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  Check,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getChatPath } from "@/lib/chat-routes";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ImageCropDialog } from "@/components/form/ImageCropDialog";
import { useSearchUsersInfinite } from "@/api/hooks/user";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { revokeBlobUrl } from "@/lib/blob-urls";
import {
  AVATAR_INPUT_ACCEPT,
  GROUP_MAX_PARTICIPANTS,
  GROUP_NAME_MAX_LENGTH,
  GROUP_NAME_MIN_LENGTH,
  USER_SEARCH_MIN_LENGTH,
  canProceedGroupStep1,
  canSubmitGroupStep2,
  getGroupNameError,
  hasUnsavedGroupDraft,
  validateAvatarFile,
} from "@/lib/dialog-utils";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chat";
import { UserAvatar } from "@/components/UserAvatar";
import type { User } from "@/types/user";

type NewGroupDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const SEARCH_DEBOUNCE_MS = 250;

function GroupSearchSkeletonRows() {
  return (
    <div className="space-y-1.5" aria-busy="true" aria-label="Searching users">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-xl px-3 py-2"
        >
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-28 rounded-md" />
            <Skeleton className="h-3 w-20 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NewGroupDialog({ open, onOpenChange }: NewGroupDialogProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<User[]>([]);
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [rawCropUrl, setRawCropUrl] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      revokeBlobUrl(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  useEffect(() => {
    return () => {
      revokeBlobUrl(rawCropUrl);
    };
  }, [rawCropUrl]);

  const navigate = useNavigate();
  const createConversation = useChatStore((state) => state.createConversation);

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

  const resetAllState = () => {
    revokeBlobUrl(avatarPreviewUrl);
    revokeBlobUrl(rawCropUrl);
    setStep(1);
    setSearch("");
    setSelected([]);
    setName("");
    setNameTouched(false);
    setSubmitAttempted(false);
    setAvatarFile(null);
    setAvatarPreviewUrl(null);
    setRawCropUrl(null);
    setIsCreating(false);
    setConfirmDiscardOpen(false);
  };

  const requestClose = () => {
    if (isCreating) return;
    if (
      hasUnsavedGroupDraft({
        selectedCount: selected.length,
        name,
        hasAvatar: Boolean(avatarFile),
        step,
      })
    ) {
      setConfirmDiscardOpen(true);
      return;
    }
    resetAllState();
    onOpenChange(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (rawCropUrl) {
        revokeBlobUrl(rawCropUrl);
        setRawCropUrl(null);
        return;
      }
      requestClose();
      return;
    }
    onOpenChange(true);
  };

  const handleDiscardConfirm = () => {
    resetAllState();
    onOpenChange(false);
  };

  const toggleUser = (user: User) => {
    setSelected((current) => {
      const exists = current.some((item) => item._id === user._id);
      if (exists) {
        return current.filter((item) => item._id !== user._id);
      }
      if (current.length >= GROUP_MAX_PARTICIPANTS) {
        toast.error(
          `Groups can have up to ${GROUP_MAX_PARTICIPANTS} participants.`
        );
        return current;
      }
      return [...current, user];
    });
  };

  const handlePickAvatar = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const check = validateAvatarFile(file);
    if (!check.valid) {
      toast.error(check.reason);
      return;
    }

    revokeBlobUrl(rawCropUrl);
    setRawCropUrl(URL.createObjectURL(file));
  };

  const handleCloseCropper = () => {
    revokeBlobUrl(rawCropUrl);
    setRawCropUrl(null);
  };

  const handleApplyCrop = (croppedFile: File) => {
    revokeBlobUrl(rawCropUrl);
    setRawCropUrl(null);
    revokeBlobUrl(avatarPreviewUrl);
    setAvatarFile(croppedFile);
    setAvatarPreviewUrl(URL.createObjectURL(croppedFile));
  };

  const handleRemoveAvatar = () => {
    revokeBlobUrl(avatarPreviewUrl);
    setAvatarFile(null);
    setAvatarPreviewUrl(null);
  };

  const handleNextStep = () => {
    if (!canProceedGroupStep1(selected.length)) return;
    setStep(2);
  };

  const handleCreate = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setSubmitAttempted(true);
    setNameTouched(true);

    if (!canSubmitGroupStep2(name, selected.length) || isCreating) return;

    setIsCreating(true);
    try {
      const created = await createConversation(
        name.trim(),
        selected.map((user) => user._id),
        avatarFile
      );
      if (created) {
        resetAllState();
        onOpenChange(false);
        navigate(getChatPath(created._id));
      }
    } finally {
      setIsCreating(false);
    }
  };

  const canNext = canProceedGroupStep1(selected.length);
  const nameError = getGroupNameError(name, nameTouched || submitAttempted);
  const trimmedNameLength = name.trim().length;
  const canCreate = canSubmitGroupStep2(name, selected.length) && !isCreating;
  const showLoadingSkeleton =
    hasMinQuery && (isDebouncing || (isFetching && users.length === 0));

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          className="flex max-h-[90dvh] max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
          onEscapeKeyDown={(event) => {
            if (rawCropUrl || confirmDiscardOpen) {
              event.preventDefault();
            }
          }}
          onPointerDownOutside={(event) => {
            if (rawCropUrl || confirmDiscardOpen) {
              event.preventDefault();
            }
          }}
        >
          <DialogHeader className="border-b border-border/80 px-5 py-4 pr-12 sm:px-6 sm:py-5">
            <div className="flex items-center gap-2">
              {step === 2 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setStep(1)}
                  disabled={isCreating}
                  aria-label="Back to member selection"
                  className="-ml-1.5 shrink-0 rounded-full"
                >
                  <ArrowLeft className="size-4" />
                </Button>
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">
                  Step {step} of 2
                </p>
                <DialogTitle className="truncate">
                  {step === 1 ? "Add group members" : "Group details"}
                </DialogTitle>
              </div>
            </div>
            <DialogDescription className="sr-only">
              {step === 1
                ? "Search and select members to add to your new group."
                : "Set a group name and optional photo before creating the group."}
            </DialogDescription>
          </DialogHeader>

          {step === 1 ? (
            <>
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Selected members
                    </span>
                    <span
                      className={cn(
                        "text-xs font-medium tabular-nums",
                        selected.length >= GROUP_MAX_PARTICIPANTS
                          ? "text-destructive"
                          : "text-muted-foreground"
                      )}
                    >
                      {selected.length} / {GROUP_MAX_PARTICIPANTS}
                    </span>
                  </div>

                  {selected.length > 0 ? (
                    <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-border/70 bg-muted/30 p-2">
                      {selected.map((user) => (
                        <span
                          key={user._id}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-row-selected-border/35 bg-row-selected py-1 pr-1.5 pl-1 text-xs font-medium text-foreground"
                        >
                          <UserAvatar user={user} size="sm" className="size-5" />
                          <span className="max-w-28 truncate">{user.name}</span>
                          <button
                            type="button"
                            onClick={() => toggleUser(user)}
                            aria-label={`Remove ${user.name}`}
                            className="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <X className="size-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                      Select at least 1 person to continue.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="group-user-search">Find people</Label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="group-user-search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search by name or @username"
                      className="pl-9"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="max-h-56 min-h-40 overflow-y-auto rounded-2xl border border-border/80 bg-card p-2">
                  {!hasMinQuery ? (
                    <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                      Type at least {USER_SEARCH_MIN_LENGTH} characters to
                      search users.
                    </p>
                  ) : showLoadingSkeleton ? (
                    <GroupSearchSkeletonRows />
                  ) : isError ? (
                    <div className="flex flex-col items-center justify-center gap-3 px-4 py-8 text-center">
                      <p className="text-sm text-destructive-soft-foreground">
                        Could not load users right now.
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
                    <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                      No users found matching &ldquo;{trimmedSearch}&rdquo;.
                    </p>
                  ) : (
                    users.map((user) => {
                      const isSelected = selected.some(
                        (item) => item._id === user._id
                      );
                      return (
                        <button
                          key={user._id}
                          type="button"
                          onClick={() => toggleUser(user)}
                          aria-pressed={isSelected}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isSelected ? "bg-row-selected" : "hover:bg-row-hover"
                          )}
                        >
                          <UserAvatar user={user} size="md" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">
                              {user.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {user.username ? `@${user.username}` : user.email}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                              isSelected
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-input-border bg-transparent"
                            )}
                          >
                            {isSelected && <Check className="size-3" />}
                          </span>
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

              <DialogFooter className="border-t border-border/80 bg-muted/20 px-5 py-3.5 sm:px-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={requestClose}
                  className="flex-1 sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleNextStep}
                  disabled={!canNext}
                  className="flex-1 sm:flex-none"
                >
                  Next
                </Button>
              </DialogFooter>
            </>
          ) : (
            <form
              onSubmit={handleCreate}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                <div className="flex flex-col items-center gap-3">
                  <div className="relative">
                    {avatarPreviewUrl ? (
                      <img
                        src={avatarPreviewUrl}
                        alt="Group photo preview"
                        className="size-20 rounded-full border border-border object-cover shadow-xs"
                      />
                    ) : (
                      <div className="flex size-20 items-center justify-center rounded-full border border-dashed border-input-border bg-muted text-muted-foreground">
                        <Users className="size-8" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isCreating}
                      aria-label={
                        avatarPreviewUrl
                          ? "Change group photo"
                          : "Add group photo"
                      }
                      className="absolute right-0 bottom-0 flex size-7 items-center justify-center rounded-full border border-background bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                    >
                      <Camera className="size-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isCreating}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {avatarPreviewUrl ? "Change photo" : "Add group photo"}
                    </Button>
                    {avatarPreviewUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isCreating}
                        onClick={handleRemoveAvatar}
                        className="text-destructive-soft-foreground hover:bg-destructive-soft"
                      >
                        <Trash2 className="mr-1.5 size-3.5" />
                        Remove
                      </Button>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={AVATAR_INPUT_ACCEPT}
                    onChange={handlePickAvatar}
                    className="hidden"
                    aria-label="Upload group photo"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="group-name">Group name</Label>
                    <span
                      className={cn(
                        "text-xs tabular-nums",
                        trimmedNameLength > GROUP_NAME_MAX_LENGTH
                          ? "font-medium text-destructive"
                          : "text-muted-foreground"
                      )}
                    >
                      {trimmedNameLength} / {GROUP_NAME_MAX_LENGTH}
                    </span>
                  </div>
                  <Input
                    id="group-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    onBlur={() => setNameTouched(true)}
                    placeholder="Weekend crew"
                    disabled={isCreating}
                    autoFocus
                    aria-invalid={Boolean(nameError)}
                    aria-describedby={
                      nameError ? "group-name-error" : "group-name-hint"
                    }
                  />
                  {nameError ? (
                    <p
                      id="group-name-error"
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {nameError}
                    </p>
                  ) : (
                    <p
                      id="group-name-hint"
                      className="text-xs text-muted-foreground"
                    >
                      Enter between {GROUP_NAME_MIN_LENGTH} and{" "}
                      {GROUP_NAME_MAX_LENGTH} characters.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-border/80 bg-muted/25 px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground">
                      {selected.length} member
                      {selected.length === 1 ? "" : "s"} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      disabled={isCreating}
                      className="text-xs font-medium text-primary-text hover:underline disabled:opacity-50"
                    >
                      Edit members
                    </button>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {selected.map((member) => member.name).join(", ")}
                  </p>
                </div>
              </div>

              <DialogFooter className="border-t border-border/80 bg-muted/20 px-5 py-3.5 sm:px-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  disabled={isCreating}
                  className="flex-1 sm:flex-none"
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={requestClose}
                  disabled={isCreating}
                  className="hidden sm:inline-flex"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={!canCreate}
                  className="flex-1 sm:flex-none"
                >
                  {isCreating && <Spinner className="mr-2 size-4" />}
                  {isCreating ? "Creating..." : "Create group"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ImageCropDialog
        open={Boolean(rawCropUrl)}
        imageSrc={rawCropUrl}
        aspect={1}
        circular
        onClose={handleCloseCropper}
        onApply={handleApplyCrop}
      />

      <AlertDialog
        open={confirmDiscardOpen}
        onOpenChange={setConfirmDiscardOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard new group?</AlertDialogTitle>
            <AlertDialogDescription>
              Your selected members and group details will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive-solid"
              onClick={handleDiscardConfirm}
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
