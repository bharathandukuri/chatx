import {
  Ban,
  Bell,
  Mail,
  Monitor,
  Palette,
  ShieldCheck,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type SettingsNavItem = {
  to: string;
  label: string;
  description: string;
  icon: LucideIcon;
};

export const SETTINGS_NAV_ITEMS: SettingsNavItem[] = [
  {
    to: "/settings/profile",
    label: "Profile",
    description: "Photo, display name, date of birth, and bio",
    icon: User,
  },
  {
    to: "/settings/account",
    label: "Account",
    description: "Username, email, password, and account deletion",
    icon: Mail,
  },
  {
    to: "/settings/notifications",
    label: "Notifications",
    description: "Desktop alerts, message previews, and permissions",
    icon: Bell,
  },
  {
    to: "/settings/appearance",
    label: "Appearance",
    description: "Light, dark, or system color mode",
    icon: Palette,
  },
  {
    to: "/settings/security",
    label: "Privacy & Security",
    description: "Two-factor authentication and chat privacy controls",
    icon: ShieldCheck,
  },
  {
    to: "/settings/sessions",
    label: "Sessions",
    description: "Active devices and remote sign-out controls",
    icon: Monitor,
  },
  {
    to: "/settings/blocked",
    label: "Blocked users",
    description: "Manage people blocked from messaging you",
    icon: Ban,
  },
];
