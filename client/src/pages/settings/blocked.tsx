import { SettingsPageHeader } from "@/components/settings/SettingsPageHeader";
import { BlockedUsersSection } from "@/components/settings/security/BlockedUsersSection";

export default function SettingsBlockedPage() {
  return (
    <div className="animate-in space-y-6 duration-300 fade-in">
      <SettingsPageHeader
        title="Blocked users"
        description="People you have blocked cannot message or call you. Unblock anyone at any time."
      />
      <BlockedUsersSection />
    </div>
  );
}
