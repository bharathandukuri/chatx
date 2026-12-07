import Redis from "ioredis";
import { createAdapter } from "@socket.io/redis-adapter";
import type { Server as SocketIOServer } from "socket.io";
import { env } from "./env.config";

let redisClient: Redis | null = null;
let socketPubClient: Redis | null = null;
let socketSubClient: Redis | null = null;
let testRedisOverride: Redis | null | undefined;

function formatSafeRedisTarget(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.hostname}:${parsed.port || "6379"}`;
  } catch {
    return "configured endpoint";
  }
}

function buildRedisClient(url: string, withKeyPrefix = true): Redis {
  const client = new Redis(url, {
    ...(withKeyPrefix ? { keyPrefix: env.REDIS_KEY_PREFIX } : {}),
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy: (times) => Math.min(times * 250, 3000),
  });

  client.on("error", (err) => {
    // Avoid unhandled error crashes; operations degrade gracefully
    if (env.NODE_ENV !== "test") {
      console.warn(`[Redis] Client warning: ${err.message}`);
    }
  });

  return client;
}

/** Connects the primary application Redis client when REDIS_URL is configured. */
export async function connectRedis(): Promise<Redis | null> {
  const url = process.env.REDIS_URL?.trim() || env.REDIS_URL;
  if (!url) {
    if (env.NODE_ENV === "production") {
      throw new Error(
        "[Startup] REDIS_URL is required in production for caching, rate limiting, and realtime fanout.",
      );
    }
    return null;
  }

  if (redisClient?.status === "ready") {
    return redisClient;
  }

  const client = buildRedisClient(url, true);
  try {
    await client.connect();
    await client.ping();
    redisClient = client;
    console.log(`[Redis] Connected to ${formatSafeRedisTarget(url)}`);
    return redisClient;
  } catch (err) {
    client.disconnect();
    if (env.NODE_ENV === "production") {
      throw err;
    }
    console.warn(
      `[Redis] Unavailable at ${formatSafeRedisTarget(url)}; falling back cleanly: ${err instanceof Error ? err.message : String(err)}`,
    );
    return null;
  }
}

/** Attaches `@socket.io/redis-adapter` using dedicated pub/sub Redis clients when connected. */
export async function attachSocketRedisAdapter(
  io: SocketIOServer,
): Promise<boolean> {
  const url = process.env.REDIS_URL?.trim() || env.REDIS_URL;
  if (!url || !isRedisReady()) {
    return false;
  }

  const pubClient = buildRedisClient(url, false);
  const subClient = buildRedisClient(url, false);
  try {
    await Promise.all([pubClient.connect(), subClient.connect()]);
    io.adapter(createAdapter(pubClient, subClient));
    socketPubClient = pubClient;
    socketSubClient = subClient;
    return true;
  } catch (err) {
    pubClient.disconnect();
    subClient.disconnect();
    console.warn(
      `[Redis] Failed to attach Socket.IO adapter: ${err instanceof Error ? err.message : String(err)}`,
    );
    return false;
  }
}

export function getRedisClient(): Redis | null {
  if (testRedisOverride !== undefined) {
    return testRedisOverride;
  }
  return redisClient;
}

export function isRedisReady(): boolean {
  const active = getRedisClient();
  if (!active) return false;
  return active.status === "ready";
}

export async function pingRedis(): Promise<"up" | "down" | "disabled"> {
  const active = getRedisClient();
  if (!active) return "disabled";
  try {
    const res = await active.ping();
    return res === "PONG" ? "up" : "down";
  } catch {
    return "down";
  }
}

export function setRedisClientForTests(client: Redis | null | undefined): void {
  testRedisOverride = client;
}

export async function disconnectRedis(): Promise<void> {
  const clients = [socketSubClient, socketPubClient, redisClient].filter(
    (c): c is Redis => Boolean(c),
  );
  socketSubClient = null;
  socketPubClient = null;
  redisClient = null;

  await Promise.all(
    clients.map(async (client) => {
      try {
        await Promise.race([
          client.quit(),
          new Promise<void>((resolve) => setTimeout(resolve, 1500)),
        ]);
      } catch {
        client.disconnect();
      }
    }),
  );
}
