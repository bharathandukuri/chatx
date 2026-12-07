import { Check, Edit2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getUserDisplayName } from "@/lib/chat-utils";
import type { PublicUser } from "@/types/chat";

type DetailPanelProfileInfoProps = {
  isGroup: boolean;
  isEditingDetails: boolean;
  isCurrentUserAdmin: boolean;
  isSubmitting: boolean;
  conversationName?: string;
  conversationDescription?: string;
  editName: string;
  editDesc: string;
  otherUser?: PublicUser;
  onEditNameChange: (value: string) => void;
  onEditDescChange: (value: string) => void;
  onStartEditing: () => void;
  onCancelEditing: () => void;
  onSaveDetails: () => void;
};

export function DetailPanelProfileInfo({
  isGroup,
  isEditingDetails,
  isCurrentUserAdmin,
  isSubmitting,
  conversationName,
  conversationDescription,
  editName,
  editDesc,
  otherUser,
  onEditNameChange,
  onEditDescChange,
  onStartEditing,
  onCancelEditing,
  onSaveDetails,
}: DetailPanelProfileInfoProps) {
  if (!isGroup) {
    return (
      <div className="w-full space-y-1 text-center">
        <h2 className="mx-auto max-w-55 truncate text-xl font-bold tracking-tight text-foreground">
          {getUserDisplayName(otherUser)}
        </h2>
        {otherUser?.username && (
          <p className="text-xs text-muted-foreground">@{otherUser.username}</p>
        )}
      </div>
    );
  }

  if (isEditingDetails) {
    return (
      <div className="w-full space-y-3 pt-2">
        <Input
          value={editName}
          onChange={(e) => onEditNameChange(e.target.value)}
          placeholder="Group name"
          className="text-center font-semibold"
        />
        <Input
          value={editDesc}
          onChange={(e) => onEditDescChange(e.target.value)}
          placeholder="Group description"
          className="text-center text-xs text-muted-foreground"
        />
        <div className="flex justify-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={isSubmitting}
            onClick={onCancelEditing}
          >
            <X className="mr-1 h-4 w-4" /> Cancel
          </Button>
          <Button size="sm" onClick={onSaveDetails} disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Check className="mr-1 h-4 w-4" />
            )}
            Save
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-center gap-2">
        <h2 className="max-w-50 truncate text-xl font-bold tracking-tight">
          {conversationName}
        </h2>
        {isCurrentUserAdmin && (
          <button
            type="button"
            onClick={onStartEditing}
            aria-label="Edit group details"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-row-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Edit2 className="h-4 w-4" />
          </button>
        )}
      </div>
      {conversationDescription && (
        <p className="mx-auto max-w-xs text-xs wrap-break-word text-muted-foreground">
          {conversationDescription}
        </p>
      )}
    </div>
  );
}
