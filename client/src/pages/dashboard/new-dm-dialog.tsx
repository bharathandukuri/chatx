import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useSearchUsersInfinite } from "@/api/hooks/user";
import { useChatStore } from "@/store/chat";
import { getAvatarUrl, getInitials } from "@/lib/chat-utils";
import type { User } from "@/types/user";

type NewDmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function NewDmDialog({ open, onOpenChange }: NewDmDialogProps) {
  const [search, setSearch] = useState("");
  const startDm = useChatStore((state) => state.startDm);

  const { data, isFetching, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useSearchUsersInfinite(search);

  const users = useMemo(
    () => data?.pages.flatMap((page) => page.data?.users ?? []) ?? [],
    [data]
  );

  const handleSelect = async (user: User) => {
    await startDm(user._id);
    setSearch("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b p-6 pb-4">
          <DialogTitle>New message</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 p-6">
          <div className="space-y-2">
            <Label htmlFor="dm-search">Find someone</Label>
            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="dm-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or @username"
                className="pl-9"
                autoFocus
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-xl border border-border/60">
            <div className="p-2">
              {search.trim().length < 2 ? (
                <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                  Type at least 2 characters to find people.
                </p>
              ) : isFetching && users.length === 0 ? (
                <div className="flex justify-center py-8">
                  <Spinner className="text-muted-foreground" />
                </div>
              ) : users.length === 0 ? (
                <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                  No users found.
                </p>
              ) : (
                users.map((user) => {
                  const avatarUrl = getAvatarUrl(user.avatar);
                  return (
                    <button
                      key={user._id}
                      type="button"
                      onClick={() => handleSelect(user)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-primary/10"
                    >
                      <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={user.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          getInitials(user.name)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {user.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          @{user.username ?? user.email}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}

              {hasNextPage && (
                <div className="p-2">
                  <button
                    type="button"
                    disabled={isFetchingNextPage}
                    onClick={() => fetchNextPage()}
                    className="w-full rounded-lg py-2 text-xs font-medium text-primary hover:bg-primary/10 disabled:opacity-50"
                  >
                    {isFetchingNextPage ? "Loading..." : "Load more"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
