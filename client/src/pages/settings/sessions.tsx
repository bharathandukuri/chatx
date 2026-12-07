import SessionsTab from "@/components/settings/session";
import { SettingsPageHeader } from "@/components/settings/SettingsPageHeader";

export default function SettingsSessionsPage() {
  return (
    <div className="animate-in space-y-6 duration-300 fade-in">
      <SettingsPageHeader
        title="Sessions"
        description="Manage your active sessions and sign out devices you don't recognise."
      />
      <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-5">
        <SessionsTab />
      </div>
    </div>
  );
}
