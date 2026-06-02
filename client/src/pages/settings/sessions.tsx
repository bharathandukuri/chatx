import SessionsTab from "@/components/settings/session"

export default function SettingsSessionsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Sessions</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your active sessions. Revoke any device you don&apos;t recognise.
        </p>
      </div>
      <div className="rounded-xl border border-border/50 bg-card p-5 shadow-sm">
        <SessionsTab />
      </div>
    </div>
  )
}
