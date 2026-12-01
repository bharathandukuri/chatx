import { useMemo } from "react";
import { Eye } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getUserDisplayName } from "@/lib/chat-utils";
import type { MessageWithStatus, PopulatedMessage, PublicUser } from "@/types/chat";

type SeenEntry = {
  key: string;
  user: PublicUser | null;
};

type SeenByModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readBy?: (PopulatedMessage | MessageWithStatus)["readBy"];
  participants?: (PublicUser | null)[];
};

function resolveSeenEntries(
  readBy: SeenByModalProps["readBy"],
  participants?: (PublicUser | null)[]
): SeenEntry[] {
  if (!readBy) return [];
  const seen = new Set<string>();
  const entries: SeenEntry[] = [];
  const participantList = participants ?? [];

  readBy.forEach((uid, idx) => {
    if (uid == null) {
      entries.push({ key: `deleted-${idx}`, user: null });
      return;
    }

    const rawObj =
      typeof uid === "object" && "_id" in uid ? (uid as PublicUser) : null;
    const uidStr = rawObj ? String(rawObj._id) : String(uid);
    if (!uidStr || seen.has(uidStr)) return;
    seen.add(uidStr);

    const matchedParticipant =
      participantList.find(
        (p): p is PublicUser => Boolean(p) && String(p!._id) === uidStr
      ) ?? (rawObj && "name" in rawObj ? rawObj : null);

    entries.push({ key: uidStr, user: matchedParticipant });
  });

  return entries;
}

export function SeenByModal({
  open,
  onOpenChange,
  readBy,
  participants,
}: SeenByModalProps) {
  const seenEntries = useMemo(
    () => resolveSeenEntries(readBy, participants),
    [readBy, participants]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" />
            Message Views
          </DialogTitle>
          <DialogDescription>
            See who has read this message.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-60 space-y-3 overflow-y-auto py-2">
          {seenEntries.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No views yet
            </p>
          ) : (
            seenEntries.map(({ key, user }) => {
              const displayName = getUserDisplayName(user);
              return (
                <div key={key} className="flex items-center gap-3">
                  <UserAvatar
                    user={user}
                    size="sm"
                    fallbackClassName="bg-primary/10 text-primary"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{displayName}</p>
                    {user?.username && (
                      <p className="truncate text-xs text-muted-foreground">
                        @{user.username}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
