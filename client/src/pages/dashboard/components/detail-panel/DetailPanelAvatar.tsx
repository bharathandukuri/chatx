import React from "react";
import { Button } from "@/components/ui/button";
import { getInitials } from "@/lib/chat-utils";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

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
  return (
    <div className="relative">
      <div
        className={cn(
          "relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-linear-to-br from-primary/20 to-primary/5 text-3xl font-semibold text-primary shadow-xs ring-4 ring-card transition-opacity",
          isLoading && "opacity-50"
        )}
      >
        {isGroup ? (
          avatarPreview ? (
            <img
              src={avatarPreview}
              alt={name}
              className="h-full w-full object-cover"
            />
          ) : groupAvatarUrl && !removeAvatar ? (
            <img
              src={groupAvatarUrl}
              alt={name}
              className="h-full w-full object-cover"
            />
          ) : (
            getInitials(name || "Group")
          )
        ) : otherUserAvatarUrl ? (
          <img
            src={otherUserAvatarUrl}
            alt={name}
            className="h-full w-full object-cover"
          />
        ) : (
          getInitials(name || "User")
        )}

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}
      </div>

      {isGroup && isEditingDetails && (
        <>
          <input
            type="file"
            ref={fileInputRef}
            onChange={onFileChange}
            accept="image/*"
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
