import { useTheme } from "@/components/theme-provider";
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
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Appearance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Customize how ChatX looks on this device.
        </p>
      </div>

      {/* Theme Settings */}
      <div className="space-y-4 rounded-xl border border-border/50 bg-card p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Palette className="h-4.5 w-4.5 text-primary" />
          <h2 className="text-sm font-semibold">Theme Mode</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Select your preferred color scheme.
        </p>

        <div className="grid grid-cols-3 gap-3">
          {themes.map(({ id, label, icon: Icon }) => {
            const isActive = theme === id;
            return (
              <button
                key={id}
                onClick={() => setTheme(id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 rounded-xl border p-5 text-sm font-medium transition-all hover:bg-muted/50",
                  isActive
                    ? "border-primary bg-primary/5 text-primary shadow-xs"
                    : "border-border/50 bg-card/50 text-muted-foreground hover:text-foreground"
                )}
              >
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    isActive ? "bg-primary text-primary-foreground" : "bg-muted"
                  )}
                >
                  <Icon className="h-5 w-5" />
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
