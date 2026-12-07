export type NotificationSettings = {
  desktopNotifications: boolean;
  messagePreviews: boolean;
};

export const NOTIFICATION_SETTINGS_STORAGE_KEY = "chatx-notification-settings";
const LEGACY_DESKTOP_KEY = "desktop-notifications";
const LEGACY_PREVIEWS_KEY = "message-previews";

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  desktopNotifications: true,
  messagePreviews: true,
};

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getNotificationSettings(
  storage: StorageLike | null = getDefaultStorage()
): NotificationSettings {
  if (!storage) return { ...DEFAULT_NOTIFICATION_SETTINGS };

  try {
    const raw = storage.getItem(NOTIFICATION_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NotificationSettings>;
      return {
        desktopNotifications:
          typeof parsed.desktopNotifications === "boolean"
            ? parsed.desktopNotifications
            : DEFAULT_NOTIFICATION_SETTINGS.desktopNotifications,
        messagePreviews:
          typeof parsed.messagePreviews === "boolean"
            ? parsed.messagePreviews
            : DEFAULT_NOTIFICATION_SETTINGS.messagePreviews,
      };
    }

    const legacyDesktop = storage.getItem(LEGACY_DESKTOP_KEY);
    const legacyPreviews = storage.getItem(LEGACY_PREVIEWS_KEY);
    if (legacyDesktop !== null || legacyPreviews !== null) {
      const migrated: NotificationSettings = {
        desktopNotifications: legacyDesktop !== "false",
        messagePreviews: legacyPreviews !== "false",
      };
      storage.setItem(
        NOTIFICATION_SETTINGS_STORAGE_KEY,
        JSON.stringify(migrated)
      );
      return migrated;
    }
  } catch {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }

  return { ...DEFAULT_NOTIFICATION_SETTINGS };
}

export function saveNotificationSettings(
  settings: NotificationSettings,
  storage: StorageLike | null = getDefaultStorage()
): NotificationSettings {
  const normalized: NotificationSettings = {
    desktopNotifications: Boolean(settings.desktopNotifications),
    messagePreviews: Boolean(settings.messagePreviews),
  };

  if (storage) {
    try {
      storage.setItem(
        NOTIFICATION_SETTINGS_STORAGE_KEY,
        JSON.stringify(normalized)
      );
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }

  return normalized;
}

export function updateNotificationSettings(
  patch: Partial<NotificationSettings>,
  storage: StorageLike | null = getDefaultStorage()
): NotificationSettings {
  const current = getNotificationSettings(storage);
  return saveNotificationSettings({ ...current, ...patch }, storage);
}
