import crypto from "node:crypto";
import { getRedisClient, isRedisReady } from "@/config/redis.config";
import { Conversation } from "@/models/conversation.model";

export const CACHE_TTL = {
  USER_ME_SECONDS: 300,
  USER_BLOCKS_SECONDS: 300,
  USER_2FA_SECONDS: 300,
  USER_SESSIONS_SECONDS: 60,
  USERNAME_AVAIL_SECONDS: 60,
  USER_SEARCH_SECONDS: 30,
  CONVERSATIONS_LIST_SECONDS: 60,
  CONVERSATION_PARTICIPANTS_SECONDS: 120,
  CONVERSATION_MESSAGES_SECONDS: 120,
  CONVERSATION_MEDIA_SECONDS: 120,
} as const;

export const EPOCH_KEYS = {
  USERS_SEARCH: "v1:epoch:users",
  convActivity: (conversationId: string) => `v1:epoch:conv:${conversationId}`,
} as const;

export const cacheKeys = {
  userMe: (userId: string) => `v1:user:me:${userId}`,
  userBlocks: (userId: string) => `v1:user:blocks:${userId}`,
  userTwoFactorStatus: (userId: string) => `v1:user:2fa:${userId}`,
  userSessions: (userId: string) => `v1:user:sessions:${userId}`,
  usernameAvail: (username: string) =>
    `v1:username:avail:${username.trim().toLowerCase()}`,
  userSearch: (
    userId: string,
    epoch: number,
    query: string,
    cursor?: string,
    limit?: number,
  ) => {
    const hash = crypto
      .createHash("sha256")
      .update(`${query}|${cursor ?? ""}|${limit ?? 10}`)
      .digest("hex")
      .slice(0, 16);
    return `v1:users:search:${userId}:e${epoch}:${hash}`;
  },
  conversationsList: (userId: string) => `v1:conv:list:${userId}`,
  conversationParticipants: (conversationId: string) =>
    `v1:conv:participants:${conversationId}`,
  conversationMessages: (
    conversationId: string,
    epoch: number,
    cursor?: string,
    limit = 50,
  ) =>
    `v1:conv:msgs:${conversationId}:e${epoch}:c${cursor || "head"}:l${limit}`,
  conversationMedia: (
    conversationId: string,
    epoch: number,
    kind: string,
    cursor?: string,
    limit = 20,
  ) =>
    `v1:conv:media:${conversationId}:e${epoch}:${kind}:c${cursor || "head"}:l${limit}`,
} as const;

export async function getCacheJson<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (!client || !isRedisReady()) return null;

  try {
    const raw = await client.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setCacheJson(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  const client = getRedisClient();
  if (!client || !isRedisReady() || ttlSeconds <= 0) return;

  try {
    const serialized = JSON.stringify(value);
    await client.set(key, serialized, "EX", ttlSeconds);
  } catch {
    // Cache writes are best-effort; ignore transient Redis errors
  }
}

export async function deleteCacheKeys(keys: string[]): Promise<void> {
  const client = getRedisClient();
  if (!client || !isRedisReady()) return;

  const uniqueKeys = Array.from(new Set(keys.filter(Boolean)));
  if (uniqueKeys.length === 0) return;

  try {
    await client.del(...uniqueKeys);
  } catch {
    // Best-effort cache invalidation
  }
}

export async function getEpoch(epochKey: string): Promise<number> {
  const client = getRedisClient();
  if (!client || !isRedisReady()) return 0;

  try {
    const raw = await client.get(epochKey);
    const parsed = Number.parseInt(raw ?? "0", 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export async function bumpEpoch(epochKey: string): Promise<void> {
  const client = getRedisClient();
  if (!client || !isRedisReady()) return;

  try {
    await client.incr(epochKey);
  } catch {
    // Best-effort epoch invalidation
  }
}

/** Cache-aside helper returning JSON data and hit metadata without failing when Redis is off. */
export async function getOrSetCache<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
): Promise<{ value: T; hit: boolean }> {
  const cached = await getCacheJson<T>(key);
  if (cached !== null) {
    return { value: cached, hit: true };
  }

  const fresh = await fetcher();
  await setCacheJson(key, fresh, ttlSeconds);
  return { value: fresh, hit: false };
}

export async function invalidateUserBlocksCache(userId: string): Promise<void> {
  await Promise.all([
    deleteCacheKeys([cacheKeys.userBlocks(userId)]),
    bumpEpoch(EPOCH_KEYS.USERS_SEARCH),
  ]);
}

export async function invalidateUserTwoFactorCache(
  userId: string,
): Promise<void> {
  await deleteCacheKeys([
    cacheKeys.userTwoFactorStatus(userId),
    cacheKeys.userMe(userId),
  ]);
}

export async function invalidateUserSessionsCache(
  userId: string,
): Promise<void> {
  await deleteCacheKeys([cacheKeys.userSessions(userId)]);
}

export async function invalidateUserProfileCache(
  userId: string,
  usernames: Array<string | undefined> = [],
): Promise<void> {
  const keys = [
    cacheKeys.userMe(userId),
    ...usernames.filter((u): u is string => Boolean(u)).map(cacheKeys.usernameAvail),
  ];

  const tasks: Array<Promise<unknown>> = [
    deleteCacheKeys(keys),
    bumpEpoch(EPOCH_KEYS.USERS_SEARCH),
  ];

  // Propagate user name/avatar/privacy updates to shared conversations
  if (isRedisReady()) {
    const conversations = await Conversation.find({ participants: userId })
      .select("_id participants")
      .lean()
      .catch(() => []);
    const peerIds = new Set<string>([userId]);
    for (const conv of conversations) {
      tasks.push(bumpEpoch(EPOCH_KEYS.convActivity(String(conv._id))));
      for (const pid of conv.participants ?? []) {
        if (pid) peerIds.add(String(pid));
      }
    }
    tasks.push(invalidateConversationsForUsers(Array.from(peerIds)));
  }

  await Promise.all(tasks);
}

export async function invalidateConversationsForUsers(
  userIds: Array<string | undefined | null>,
): Promise<void> {
  const keys = userIds
    .filter((id): id is string => Boolean(id))
    .map(cacheKeys.conversationsList);
  await deleteCacheKeys(keys);
}

export async function invalidateConversationActivity(
  conversationId: string,
  participantIds?: Array<string | undefined | null>,
): Promise<void> {
  let ids = participantIds;
  if (!ids && isRedisReady()) {
    const conv = await Conversation.findById(conversationId)
      .select("participants")
      .lean()
      .catch(() => null);
    ids = (conv?.participants ?? []).map((p) => (p ? String(p) : ""));
  }

  await Promise.all([
    bumpEpoch(EPOCH_KEYS.convActivity(conversationId)),
    ids ? invalidateConversationsForUsers(ids) : Promise.resolve(),
  ]);
}

export async function invalidateConversationMembership(
  conversationId: string,
  affectedUserIds: Array<string | undefined | null>,
): Promise<void> {
  await Promise.all([
    deleteCacheKeys([cacheKeys.conversationParticipants(conversationId)]),
    bumpEpoch(EPOCH_KEYS.convActivity(conversationId)),
    bumpEpoch(EPOCH_KEYS.USERS_SEARCH),
    invalidateConversationsForUsers(affectedUserIds),
  ]);
}
