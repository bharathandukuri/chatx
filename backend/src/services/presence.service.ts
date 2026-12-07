import { User } from "@/models/user.model";

export const DEFAULT_OFFLINE_GRACE_MS = 3000;

let offlineGraceMs = DEFAULT_OFFLINE_GRACE_MS;
const connectionCount = new Map<string, number>();
const offlineTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Configures the disconnect grace period in milliseconds (intended for testing). */
export function setPresenceOfflineGraceMs(ms: number): void {
  offlineGraceMs = Math.max(0, ms);
}

/** Clears stale online flags in MongoDB before accepting new socket connections or during shutdown. */
export async function resetAllPresence(): Promise<void> {
  await User.updateMany({ isOnline: true }, { isOnline: false });
}

/** Cancels all pending offline grace timers (for shutdown or test teardown). */
export function clearAllPresenceTimers(): void {
  for (const timer of offlineTimers.values()) {
    clearTimeout(timer);
  }
  offlineTimers.clear();
}

/** Marks a socket connection online for the user and reports whether the user transitioned from offline. */
export async function setUserOnline(
  userId: string,
): Promise<{ becameOnline: boolean }> {
  const pendingTimer = offlineTimers.get(userId);
  const hadPendingTimer = Boolean(pendingTimer);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    offlineTimers.delete(userId);
  }

  const count = connectionCount.get(userId) ?? 0;
  connectionCount.set(userId, count + 1);

  if (count === 0 && !hadPendingTimer) {
    await User.updateOne({ _id: userId }, { isOnline: true });
    return { becameOnline: true };
  }

  return { becameOnline: false };
}

/**
 * Decrements active socket count and, when the last socket closes, schedules marking
 * the user offline in MongoDB after the configured grace period.
 */
export async function scheduleUserOffline(
  userId: string,
  onOfflineConfirmed?: (lastSeenAt: Date) => Promise<void> | void,
): Promise<void> {
  const count = connectionCount.get(userId) ?? 1;
  if (count > 1) {
    connectionCount.set(userId, count - 1);
    return;
  }

  connectionCount.delete(userId);
  const existing = offlineTimers.get(userId);
  if (existing) {
    clearTimeout(existing);
    offlineTimers.delete(userId);
  }

  const finalize = async () => {
    offlineTimers.delete(userId);
    if ((connectionCount.get(userId) ?? 0) > 0) return;

    const lastSeenAt = new Date();
    await User.updateOne({ _id: userId }, { isOnline: false, lastSeenAt });
    await onOfflineConfirmed?.(lastSeenAt);
  };

  if (offlineGraceMs <= 0) {
    await finalize();
    return;
  }

  const timer = setTimeout(() => {
    void finalize().catch((err) => {
      console.error("Failed to finalize offline presence:", err);
    });
  }, offlineGraceMs);
  timer.unref?.();
  offlineTimers.set(userId, timer);
}

/** Immediately decrements or marks a user offline (used by direct cleanup or synchronous paths). */
export async function setUserOffline(userId: string): Promise<void> {
  const count = connectionCount.get(userId) ?? 1;
  if (count <= 1) {
    const pendingTimer = offlineTimers.get(userId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      offlineTimers.delete(userId);
    }
    connectionCount.delete(userId);
    await User.updateOne(
      { _id: userId },
      { isOnline: false, lastSeenAt: new Date() },
    );
  } else {
    connectionCount.set(userId, count - 1);
  }
}

/** Reports whether the user currently has at least one active connected socket in memory. */
export function isUserOnline(userId: string): boolean {
  return (connectionCount.get(userId) ?? 0) > 0;
}

/** Clears in-memory connection counts and pending offline timers for a deleted user. */
export function clearUserPresence(userId: string): void {
  const pendingTimer = offlineTimers.get(userId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    offlineTimers.delete(userId);
  }
  connectionCount.delete(userId);
}

/** Queries MongoDB for IDs of users currently marked online. */
export async function getOnlineUserIds(): Promise<string[]> {
  const users = await User.find({ isOnline: true }).select("_id").lean();
  return users.map((u) => u._id.toString());
}

/** Returns ISO lastSeenAt timestamps keyed by user ID for the supplied IDs. */
export async function getLastSeenMap(
  userIds: string[],
): Promise<Record<string, string>> {
  if (userIds.length === 0) return {};
  const users = await User.find({ _id: { $in: userIds } })
    .select("_id lastSeenAt")
    .lean();
  const result: Record<string, string> = {};
  for (const u of users) {
    if (u.lastSeenAt) {
      result[u._id.toString()] = (u.lastSeenAt as Date).toISOString();
    }
  }
  return result;
}
