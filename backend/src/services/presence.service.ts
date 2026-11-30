import { User } from "@/models/user.model";

const connectionCount = new Map<string, number>();

export async function setUserOnline(userId: string): Promise<void> {
  const count = connectionCount.get(userId) ?? 0;
  connectionCount.set(userId, count + 1);
  if (count === 0) {
    await User.updateOne({ _id: userId }, { isOnline: true });
  }
}

export async function setUserOffline(userId: string): Promise<void> {
  const count = connectionCount.get(userId) ?? 1;
  if (count <= 1) {
    connectionCount.delete(userId);
    await User.updateOne(
      { _id: userId },
      { isOnline: false, lastSeenAt: new Date() },
    );
  } else {
    connectionCount.set(userId, count - 1);
  }
}

export function isUserOnline(userId: string): boolean {
  return (connectionCount.get(userId) ?? 0) > 0;
}

export function clearUserPresence(userId: string): void {
  connectionCount.delete(userId);
}

export async function getOnlineUserIds(): Promise<string[]> {
  const users = await User.find({ isOnline: true }).select("_id").lean();
  return users.map((u) => u._id.toString());
}

export async function getLastSeenMap(
  userIds: string[],
): Promise<Record<string, string>> {
  if (userIds.length === 0) return {};
  const users = await User.find({ _id: { $in: userIds } })
    .select("_id lastSeenAt")
    .lean();
  const result: Record<string, string> = {};
  for (const u of users) {
    if (u.lastSeenAt)
      result[u._id.toString()] = (u.lastSeenAt as Date).toISOString();
  }
  return result;
}
