import ProfileTab from "@/components/settings/profile";
import { SettingsPageHeader } from "@/components/settings/SettingsPageHeader";

export default function SettingsProfilePage() {
  return (
    <div className="animate-in space-y-6 duration-300 fade-in">
      <SettingsPageHeader
        title="Profile"
        description="Manage your public profile photo, name, date of birth, and bio."
      />
      <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-6">
        <ProfileTab />
      </div>
    </div>
  );
}
