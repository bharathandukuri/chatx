import React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/UserAvatar";
import { Loader2 } from "lucide-react";
import { AVATAR_INPUT_ACCEPT } from "@/lib/dialog-utils";

type DetailPanelAvatarProps = {
  isGroup: boolean;
  avatarPreview: string | null;
  groupAvatarUrl: string | null;
  removeAvatar: boolean;
  name: string;
  isEditingDetails: boolean;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveAvatar: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  otherUserAvatarUrl: string | null;
  isLoading?: boolean;
};

export function DetailPanelAvatar({
  isGroup,
  avatarPreview,
  groupAvatarUrl,
  removeAvatar,
  name,
  isEditingDetails,
  onFileChange,
  onRemoveAvatar,
  fileInputRef,
  otherUserAvatarUrl,
  isLoading = false,
}: DetailPanelAvatarProps) {
  const activeSrc = isGroup
    ? (avatarPreview ?? (removeAvatar ? null : groupAvatarUrl))
    : otherUserAvatarUrl;
  const resolvedName = name || (isGroup ? "Group" : undefined);

  return (
    <div className="relative">
      <UserAvatar
        src={activeSrc}
        name={resolvedName}
        size="2xl"
        className={cn(
          "shadow-xs ring-4 ring-card transition-opacity",
          isLoading && "opacity-50"
        )}
      >
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-scrim">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}
      </UserAvatar>

      {isGroup && isEditingDetails && (
        <>
          <input
            type="file"
            ref={fileInputRef}
            onChange={onFileChange}
            accept={AVATAR_INPUT_ACCEPT}
            aria-label="Change group photo"
            className="hidden"
            disabled={isLoading}
          />
          <div className="mt-2 flex justify-center gap-2">
            <Button
              size="xs"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              type="button"
              disabled={isLoading}
            >
              Change Photo
            </Button>
            {((groupAvatarUrl && !removeAvatar) || avatarPreview) && (
              <Button
                size="xs"
                variant="destructive"
                onClick={onRemoveAvatar}
                type="button"
                disabled={isLoading}
              >
                Remove
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default DetailPanelAvatar;
