import ProfileTab from "@/components/settings/profile"

export default function SettingsProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your public profile information.
        </p>
      </div>
      <div className="rounded-xl border border-border/50 bg-card p-6 shadow-sm">
        <ProfileTab />
      </div>
    </div>
  )
}
