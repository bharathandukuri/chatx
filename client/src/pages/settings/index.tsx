import { Link, Navigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useIsMobileViewport } from "@/hooks/use-media-query";
import { SETTINGS_NAV_ITEMS } from "./settings-nav";

export default function SettingsIndexPage() {
  const isMobile = useIsMobileViewport();

  if (!isMobile) {
    return <Navigate to="/settings/profile" replace />;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="font-heading text-xl font-bold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Choose a section to manage your account and preferences.
        </p>
      </div>

      <nav
        aria-label="Settings menu"
        className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs"
      >
        {SETTINGS_NAV_ITEMS.map(({ to, label, description, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-w-0 items-center gap-3 px-4 py-3.5 transition-colors hover:bg-row-hover focus-visible:bg-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <Icon className="size-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">
                {label}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {description}
              </p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
