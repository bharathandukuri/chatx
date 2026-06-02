import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { useSearchUsersInfinite } from "@/api/hooks/user";
import { useChatStore } from "@/store/chat";
import { cn } from "@/lib/utils";
import { getAvatarUrl, getInitials } from "@/lib/chat-utils";
import type { User } from "@/types/user";

type NewGroupDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function NewGroupDialog({ open, onOpenChange }: NewGroupDialogProps) {
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<User[]>([]);

  const createConversation = useChatStore((state) => state.createConversation);

  const { data, isFetching, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useSearchUsersInfinite(search);

  const users = useMemo(
    () => data?.pages.flatMap((page) => page.data?.users ?? []) ?? [],
    [data]
  );

  const toggleUser = (user: User) => {
    setSelected((current) => {
      const exists = current.some((item) => item._id === user._id);
      if (exists) {
        return current.filter((item) => item._id !== user._id);
      }
      return [...current, user];
    });
  };

  const handleCreate = async () => {
    const groupName = name.trim();
    if (groupName.length < 3 || selected.length === 0) return;

    await createConversation(
      groupName,
      selected.map((user) => user._id)
    );

    setName("");
    setSearch("");
    setSelected([]);
    onOpenChange(false);
  };

  const canCreate = name.trim().length >= 3 && selected.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b p-6 pb-4">
          <DialogTitle>Create group</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 p-6">
          <div className="space-y-2">
            <Label htmlFor="group-name">Group name</Label>
            <Input
              id="group-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Weekend crew"
            />
          </div>

          {selected.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selected.map((user) => (
                <button
                  key={user._id}
                  type="button"
                  onClick={() => toggleUser(user)}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                >
                  {user.name}
                  <X className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="user-search">Add people</Label>
            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="user-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or @username"
                className="pl-9"
              />
            </div>
          </div>

          <ScrollArea className="h-56 rounded-xl border border-border/60">
            <div className="p-2">
              {search.trim().length < 2 ? (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                  Type at least 2 characters to search users.
                </p>
              ) : isFetching && users.length === 0 ? (
                <div className="flex justify-center py-8">
                  <Spinner className="text-muted-foreground" />
                </div>
              ) : users.length === 0 ? (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                  No users found.
                </p>
              ) : (
                users.map((user) => {
                  const isSelected = selected.some(
                    (item) => item._id === user._id
                  );
                  const avatarUrl = getAvatarUrl(user.avatar);

                  return (
                    <button
                      key={user._id}
                      type="button"
                      onClick={() => toggleUser(user)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                        isSelected
                          ? "bg-primary/10"
                          : "hover:bg-muted"
                      )}
                    >
                      <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold">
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
                      {isSelected && (
                        <Check className="h-4 w-4 shrink-0 text-primary" />
                      )}
                    </button>
                  );
                })
              )}

              {hasNextPage && (
                <div className="p-2">
                  <Button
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
          </ScrollArea>
        </div>

        <DialogFooter className="border-t bg-muted/20 p-6">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={!canCreate}>
            Create group
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
