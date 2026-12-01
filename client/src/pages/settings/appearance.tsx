import { useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  getNotificationPermission,
  requestNotificationPermission,
  type NotificationPermissionState,
} from "@/lib/notification-service";
import {
  getNotificationSettings,
  updateNotificationSettings,
  type NotificationSettings,
} from "@/lib/notification-settings";
import { Bell, Monitor, Moon, Palette, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

const themes = [
  { id: "light" as const, label: "Light", icon: Sun },
  { id: "dark" as const, label: "Dark", icon: Moon },
  { id: "system" as const, label: "System", icon: Monitor },
];

export default function SettingsAppearancePage() {
  const { theme, setTheme } = useTheme();
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() =>
    getNotificationSettings()
  );
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermission()
  );

  const handleDesktopNotificationsChange = async (enabled: boolean) => {
    const next = updateNotificationSettings({ desktopNotifications: enabled });
    setNotifSettings(next);

    if (enabled) {
      const nextPermission = await requestNotificationPermission();
      setPermission(nextPermission);
    }
  };

  const handleMessagePreviewsChange = (enabled: boolean) => {
    const next = updateNotificationSettings({ messagePreviews: enabled });
    setNotifSettings(next);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Appearance</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Customize how ChatX looks and notifies you on this device.
        </p>
      </div>

      {/* Theme Settings */}
      <div className="rounded-xl border border-border/50 bg-card p-6 shadow-xs space-y-4">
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
                  "flex flex-col items-center justify-center gap-3 rounded-xl border p-5 transition-all text-sm font-medium hover:bg-muted/50",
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

      {/* Notifications Settings */}
      <div className="rounded-xl border border-border/50 bg-card p-6 shadow-xs space-y-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bell className="h-4.5 w-4.5 text-primary" />
            <h2 className="text-sm font-semibold">Notifications</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Control desktop alerts when ChatX is hidden or unfocused.
          </p>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="desktop-notifications" className="text-sm font-medium">
              Desktop notifications
            </Label>
            <p className="text-xs text-muted-foreground">
              Show a notification for new unmuted messages while away from the tab.
            </p>
          </div>
          <Switch
            id="desktop-notifications"
            checked={notifSettings.desktopNotifications}
            onCheckedChange={(checked) => void handleDesktopNotificationsChange(checked)}
          />
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-border/40 pt-4">
          <div className="space-y-0.5">
            <Label htmlFor="message-previews" className="text-sm font-medium">
              Message previews
            </Label>
            <p className="text-xs text-muted-foreground">
              Include sender name and message text inside desktop notifications.
            </p>
          </div>
          <Switch
            id="message-previews"
            checked={notifSettings.messagePreviews}
            disabled={!notifSettings.desktopNotifications}
            onCheckedChange={handleMessagePreviewsChange}
          />
        </div>

        {permission === "denied" && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            Browser notification permission is currently blocked for this site. Re-enable notifications in your browser settings to receive desktop alerts.
          </p>
        )}

        {permission === "unsupported" && (
          <p className="rounded-lg border border-border/50 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            Desktop notifications are not supported in this browser.
          </p>
        )}
      </div>
    </div>
  );
}
