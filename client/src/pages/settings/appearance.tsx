import { useTheme } from "@/components/theme-provider";
import { SettingsPageHeader } from "@/components/settings/SettingsPageHeader";
import { Monitor, Moon, Palette, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

const themes = [
  { id: "light" as const, label: "Light", icon: Sun },
  { id: "dark" as const, label: "Dark", icon: Moon },
  { id: "system" as const, label: "System", icon: Monitor },
];

export default function SettingsAppearancePage() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="animate-in space-y-6 duration-300 fade-in">
      <SettingsPageHeader
        title="Appearance"
        description="Customize how ChatX looks on this device."
      />

      <div className="space-y-4 rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-6">
        <div className="flex items-center gap-2">
          <Palette className="h-4.5 w-4.5 text-primary-text" />
          <h2 className="text-sm font-semibold text-foreground">Theme Mode</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Select your preferred color scheme.
        </p>

        <div
          role="radiogroup"
          aria-label="Theme mode"
          className="grid grid-cols-3 gap-2 sm:gap-3"
        >
          {themes.map(({ id, label, icon: Icon }) => {
            const isActive = theme === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => setTheme(id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-2.5 rounded-xl border p-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3 sm:p-5 sm:text-sm",
                  isActive
                    ? "border-row-selected-border bg-row-selected text-primary-text shadow-xs"
                    : "border-border/80 bg-card text-muted-foreground hover:bg-row-hover hover:text-foreground"
                )}
              >
                <div
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-xl sm:h-10 sm:w-10",
                    isActive ? "bg-primary text-primary-foreground" : "bg-muted"
                  )}
                >
                  <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                </div>
                <span className="capitalize">{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
