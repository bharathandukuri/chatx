import { Search } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { PublicUser } from "@/types/chat";

type AddMemberBoxProps = {
  query: string;
  onQueryChange: (value: string) => void;
  isSearching: boolean;
  results: PublicUser[];
  busyMemberId?: string | null;
  onAddMember: (userId: string) => void;
};

export function AddMemberBox({
  query,
  onQueryChange,
  isSearching,
  results,
  busyMemberId,
  onAddMember,
}: AddMemberBoxProps) {
  const trimmedLength = query.trim().length;

  return (
    <div className="animate-in space-y-2.5 rounded-xl border border-border/40 bg-muted/20 p-3 duration-150 slide-in-from-top-2">
      <div className="relative">
        <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search by name or @username..."
          className="h-9 rounded-lg pl-8.5 text-xs"
          autoFocus
        />
      </div>

      {isSearching && (
        <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground">
          <Spinner className="h-3.5 w-3.5" />
          Searching...
        </div>
      )}

      {!isSearching && trimmedLength >= 2 && results.length === 0 && (
        <p className="py-3 text-center text-[11px] text-muted-foreground">
          No users found
        </p>
      )}

      {results.length > 0 && (
        <div className="scrollbar-thin max-h-48 space-y-1 overflow-y-auto">
          {results.map((user) => (
            <div
              key={user._id}
              className="flex items-center justify-between rounded-lg p-2 transition-colors hover:bg-row-hover"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar user={user} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {user.name}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    @{user.username}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                className="h-7 shrink-0 px-3 text-xs"
                disabled={busyMemberId === user._id}
                onClick={() => onAddMember(user._id)}
              >
                {busyMemberId === user._id ? "Adding..." : "Add"}
              </Button>
            </div>
          ))}
        </div>
      )}

      {trimmedLength < 2 && (
        <p className="py-2 text-center text-[11px] text-muted-foreground">
          Type at least 2 characters to search for users to add
        </p>
      )}
    </div>
  );
}
