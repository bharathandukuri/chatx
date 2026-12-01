import { useState } from "react";
import { toast } from "sonner";
import { Bell, CheckCircle2, RefreshCw, Send, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  getNotificationPermission,
  getNotificationPermissionMeta,
  requestNotificationPermission,
  sendTestNotification,
  type NotificationPermissionState,
} from "@/lib/notification-service";
import {
  getNotificationSettings,
  updateNotificationSettings,
  type NotificationSettings,
} from "@/lib/notification-settings";

export default function SettingsNotificationsPage() {
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() =>
    getNotificationSettings()
  );
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermission()
  );
  const [sendingTest, setSendingTest] = useState(false);

  const permissionMeta = getNotificationPermissionMeta(permission);
  const canSendTest =
    notifSettings.desktopNotifications &&
    permission !== "denied" &&
    permission !== "unsupported";

  const handleDesktopNotificationsChange = async (enabled: boolean) => {
    const next = updateNotificationSettings({ desktopNotifications: enabled });
    setNotifSettings(next);

    if (enabled && permission === "default") {
      const nextPermission = await requestNotificationPermission();
      setPermission(nextPermission);
    }
  };

  const handleMessagePreviewsChange = (enabled: boolean) => {
    const next = updateNotificationSettings({ messagePreviews: enabled });
    setNotifSettings(next);
  };

  const handleEnablePermission = async () => {
    const nextPermission = await requestNotificationPermission();
    setPermission(nextPermission);
    if (nextPermission === "granted") {
      if (!notifSettings.desktopNotifications) {
        setNotifSettings(
          updateNotificationSettings({ desktopNotifications: true })
        );
      }
      toast.success("Desktop notifications enabled");
    } else if (nextPermission === "denied") {
      toast.error("Browser notification permission was blocked");
    }
  };

  const handleSendTest = async () => {
    if (sendingTest) return;
    if (!notifSettings.desktopNotifications) {
      toast.error("Turn on Desktop notifications to send a test alert.");
      return;
    }

    setSendingTest(true);
    try {
      const result = await sendTestNotification(notifSettings.messagePreviews);
      setPermission(result.permission);
      if (result.sent) {
        toast.success("Test notification sent");
      } else if (result.error) {
        toast.error(result.error);
      }
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="animate-in space-y-6 duration-300 fade-in">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Notifications</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Control browser notification permission and alert preferences for new
          messages on this device.
        </p>
      </div>

      {/* Browser Permission Status */}
      <div className="space-y-4 rounded-xl border border-border/50 bg-card p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Bell className="h-4.5 w-4.5 text-primary" />
              <h2 className="text-sm font-semibold">Browser Permission</h2>
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                  permission === "granted" &&
                    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                  permission === "denied" &&
                    "bg-destructive/15 text-destructive",
                  permission === "default" &&
                    "bg-amber-500/15 text-amber-800 dark:text-amber-300",
                  permission === "unsupported" &&
                    "bg-muted text-muted-foreground"
                )}
              >
                {permissionMeta.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {permissionMeta.description}
            </p>
          </div>

          {permissionMeta.canRequest && (
            <Button
              type="button"
              size="sm"
              onClick={() => void handleEnablePermission()}
            >
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              Enable notifications
            </Button>
          )}

          {permission === "denied" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setPermission(getNotificationPermission())}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Recheck
            </Button>
          )}
        </div>

        {permissionMeta.instructions && (
          <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{permissionMeta.instructions}</p>
          </div>
        )}
      </div>

      {/* Notification Preferences */}
      <div className="space-y-5 rounded-xl border border-border/50 bg-card p-6 shadow-xs">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label
              htmlFor="desktop-notifications"
              className="text-sm font-medium"
            >
              Desktop notifications
            </Label>
            <p className="text-xs text-muted-foreground">
              Show an alert for incoming unmuted messages when ChatX is hidden or
              unfocused.
            </p>
          </div>
          <Switch
            id="desktop-notifications"
            checked={notifSettings.desktopNotifications}
            onCheckedChange={(checked) =>
              void handleDesktopNotificationsChange(checked)
            }
          />
        </div>

        <div
          className={cn(
            "flex items-center justify-between gap-4 border-t border-border/40 pt-4 transition-opacity",
            !notifSettings.desktopNotifications && "opacity-60"
          )}
        >
          <div className="space-y-0.5">
            <Label htmlFor="message-previews" className="text-sm font-medium">
              Message previews
            </Label>
            <p className="text-xs text-muted-foreground">
              {notifSettings.desktopNotifications
                ? "Include sender name and message text inside desktop notifications."
                : "Include sender name and message text when desktop notifications are enabled."}
            </p>
          </div>
          <Switch
            id="message-previews"
            checked={notifSettings.messagePreviews}
            disabled={!notifSettings.desktopNotifications}
            onCheckedChange={handleMessagePreviewsChange}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 pt-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium">Test alert</p>
            <p className="text-xs text-muted-foreground">
              {notifSettings.desktopNotifications
                ? "Send a sample desktop notification with your current preview setting."
                : "Turn on desktop notifications to send a test alert."}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canSendTest || sendingTest}
            onClick={() => void handleSendTest()}
          >
            <Send className="mr-1.5 h-3.5 w-3.5" />
            Send test notification
          </Button>
        </div>
      </div>
    </div>
  );
}
