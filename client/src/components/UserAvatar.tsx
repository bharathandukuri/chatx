import type { ReactNode } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DELETED_USER_NAME,
  getAvatarFallbackStyle,
  resolveAvatarData,
} from "@/lib/chat-utils";
import type { FileDetails } from "@/types/file-details";
import type { PublicUser } from "@/types/user";
import { cn } from "@/lib/utils";

export type UserAvatarSize = "sm" | "md" | "lg" | "2xl";

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  sm: "size-8",
  md: "size-9",
  lg: "size-10",
  "2xl": "size-24",
};

const FALLBACK_CLASSES: Record<UserAvatarSize, string> = {
  sm: "text-xs font-semibold",
  md: "text-xs font-semibold",
  lg: "text-sm font-semibold",
  "2xl": "text-3xl font-semibold",
};

const DOT_CLASSES: Record<UserAvatarSize, string> = {
  sm: "h-2.5 w-2.5",
  md: "h-3 w-3",
  lg: "h-3 w-3",
  "2xl": "h-4 w-4",
};

export type UserAvatarProps = {
  user?: (Pick<PublicUser, "name" | "avatar"> & { _id?: string }) | null;
  seed?: string | null;
  avatar?: FileDetails | null;
  src?: string | null;
  name?: string | null;
  size?: UserAvatarSize;
  isOnline?: boolean;
  badge?: ReactNode;
  fallback?: ReactNode;
  className?: string;
  fallbackClassName?: string;
  children?: ReactNode;
};

/**
 * Shared avatar component with normalized upload URL resolution,
 * deterministic initials fallback, null/"Deleted user" safety, and online dot.
 */
export function UserAvatar({
  user,
  seed,
  avatar,
  src,
  name,
  size = "md",
  isOnline = false,
  badge,
  fallback,
  className,
  fallbackClassName,
  children,
}: UserAvatarProps) {
  const resolved = resolveAvatarData({ user, avatar, src, name });
  const colorSeed =
    seed?.trim() ||
    user?._id?.trim() ||
    (resolved.alt !== DELETED_USER_NAME ? resolved.alt : undefined);
  const fallbackStyle = getAvatarFallbackStyle({
    seed: colorSeed,
    isDeleted: resolved.alt === DELETED_USER_NAME && !colorSeed,
  });

  return (
    <Avatar className={cn(SIZE_CLASSES[size], className)}>
      {resolved.src && (
        <AvatarImage src={resolved.src} alt={resolved.alt} />
      )}
      <AvatarFallback
        style={fallbackStyle}
        className={cn(FALLBACK_CLASSES[size], fallbackClassName)}
      >
        {fallback ?? resolved.initials}
      </AvatarFallback>
      {children}
      {badge}
      {isOnline && (
        <span
          aria-label="Online"
          className={cn(
            "absolute right-0 bottom-0 z-10 rounded-full border-2 border-card bg-online-dot",
            DOT_CLASSES[size]
          )}
        />
      )}
    </Avatar>
  );
}

export default UserAvatar;
