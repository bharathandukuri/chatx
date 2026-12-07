import Redis from "ioredis";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertTestDatabaseUri } from "./setup";

const { REDIS_TEST_MONGO_URI } = vi.hoisted(() => {
  const mongoUri = "mongodb://127.0.0.1:27017/chatx-redis-test";
  process.env.MONGO_URI = mongoUri;
  return { REDIS_TEST_MONGO_URI: mongoUri };
});

import app from "@/app";
import { setRedisClientForTests } from "@/config/redis.config";
import { Conversation } from "@/models/conversation.model";
import { Message } from "@/models/message.model";
import { User } from "@/models/user.model";
import { getMessages, sendMessage } from "@/services/message";
import { removeParticipant } from "@/services/conversation";
import { getMe, updateProfile } from "@/services/user";
import { generateAccessToken } from "@/utils/jwt";

function createInMemoryRedisMock() {
  const store = new Map<string, { value: string; expiresAt?: number }>();

  const prune = (key: string) => {
    const entry = store.get(key);
    if (!entry) return null;
    if (entry.expiresAt && entry.expiresAt <= Date.now()) {
      store.delete(key);
      return null;
    }
    return entry;
  };

  const client = {
    status: "ready",
    async get(key: string) {
      return prune(key)?.value ?? null;
    },
    async set(key: string, value: string, mode?: string, ttlSeconds?: number) {
      const expiresAt =
        mode === "EX" && typeof ttlSeconds === "number"
          ? Date.now() + ttlSeconds * 1000
          : undefined;
      store.set(key, { value, expiresAt });
      return "OK";
    },
    async del(...keys: string[]) {
      let deleted = 0;
      for (const k of keys) {
        if (store.delete(k)) deleted += 1;
      }
      return deleted;
    },
    async incr(key: string) {
      const current = Number.parseInt(prune(key)?.value ?? "0", 10) || 0;
      const next = current + 1;
      store.set(key, { value: String(next) });
      return next;
    },
    async ping() {
      return "PONG";
    },
    store,
  };

  return client;
}

async function createVerifiedUser(name: string, email: string, username: string) {
  const user = await User.create({
    name,
    email,
    username,
    password: "Password123!",
    dob: new Date("1995-05-01"),
    isEmailVerified: true,
    sessions: [
      {
        token: "session-hash",
        deviceType: "Desktop",
        expiresAt: new Date(Date.now() + 3600_000),
      },
    ],
  });
  const token = generateAccessToken(
    user._id.toString(),
    user.sessions[0]._id.toString(),
  );
  return { user, token };
}

describe("Redis caching, invalidation, and API rate limiting protocols", () => {
  const origRateLimitEnv = process.env.RATE_LIMIT_ENABLED;

  beforeAll(async () => {
    assertTestDatabaseUri(REDIS_TEST_MONGO_URI);
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(REDIS_TEST_MONGO_URI);
    }
  });

  beforeEach(async () => {
    process.env.RATE_LIMIT_ENABLED = "false";
    setRedisClientForTests(undefined);
    await Promise.all([
      User.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
    ]);
  });

  afterEach(() => {
    process.env.RATE_LIMIT_ENABLED = origRateLimitEnv;
    setRedisClientForTests(undefined);
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect();
  });

  it("serves getMe from Redis cache and invalidates immediately on updateProfile", async () => {
    const mockRedis = createInMemoryRedisMock();
    setRedisClientForTests(mockRedis as never);

    const { user } = await createVerifiedUser("Alice", "alice-cache@example.com", "alicecache");
    const userId = user._id.toString();

    const spyFind = vi.spyOn(User, "findById");

    // 1st read -> DB miss -> populated into Redis
    const res1 = await getMe(userId);
    expect(res1.user.name).toBe("Alice");
    expect(spyFind).toHaveBeenCalledTimes(1);

    // 2nd read -> Redis hit -> DB not queried again
    const res2 = await getMe(userId);
    expect(res2.user.name).toBe("Alice");
    expect(spyFind).toHaveBeenCalledTimes(1);

    // Mutation updates DB and invalidates cache
    await updateProfile(userId, { name: "Alice Updated" });
    const res3 = await getMe(userId);
    expect(res3.user.name).toBe("Alice Updated");
    expect(spyFind).toHaveBeenCalledTimes(3); // once in updateProfile, once after cache invalidation
  });

  it("caches conversation messages safely, invalidates on new message, and blocks removed members despite warm cache", async () => {
    const mockRedis = createInMemoryRedisMock();
    setRedisClientForTests(mockRedis as never);

    const alice = await createVerifiedUser("Alice", "alice-mc@example.com", "alicemc");
    const bob = await createVerifiedUser("Bob", "bob-mc@example.com", "bobmc");
    const carol = await createVerifiedUser("Carol", "carol-mc@example.com", "carolmc");

    const group = await Conversation.create({
      isGroup: true,
      name: "Cached Group",
      participants: [alice.user._id, bob.user._id, carol.user._id],
      admin: [alice.user._id],
    });
    const convId = group._id.toString();

    await sendMessage({
      conversationId: convId,
      userId: alice.user._id.toString(),
      text: "Message #1",
    });

    const msgFindSpy = vi.spyOn(Message, "find");

    // 1st fetch populates message cache
    const page1 = await getMessages(convId, bob.user._id.toString());
    expect(page1.messages).toHaveLength(1);
    expect(msgFindSpy).toHaveBeenCalledTimes(1);

    // 2nd fetch hits Redis cache without querying Message.find again
    const page2 = await getMessages(convId, bob.user._id.toString());
    expect(page2.messages).toHaveLength(1);
    expect(msgFindSpy).toHaveBeenCalledTimes(1);

    // Sending another message bumps conversation activity epoch -> next read fetches fresh list
    await sendMessage({
      conversationId: convId,
      userId: bob.user._id.toString(),
      text: "Message #2",
    });
    const page3 = await getMessages(convId, alice.user._id.toString());
    expect(page3.messages.map((m: any) => m.text)).toEqual([
      "Message #1",
      "Message #2",
    ]);
    expect(msgFindSpy).toHaveBeenCalledTimes(2);

    // Removing Carol invalidates participants cache immediately so Carol cannot read cached messages
    await removeParticipant(
      convId,
      alice.user._id.toString(),
      carol.user._id.toString(),
    );

    const carolRes = await request(app)
      .get(`/api/messages/${convId}`)
      .set("Authorization", `Bearer ${carol.token}`);
    expect(carolRes.status).toBe(403);
  });

  it("enforces tiered rate limiting across auth and authenticated API endpoints with 429 and RateLimit headers", async () => {
    process.env.RATE_LIMIT_ENABLED = "true";

    const alice = await createVerifiedUser("Alice", "alice-rl@example.com", "alicerl");

    // 1. Strict auth forgot-password limiter (limit: 5 / 15m)
    for (let i = 0; i < 5; i++) {
      const ok = await request(app).post(
        "/api/auth/forgot-password/nobody-rl@example.com",
      );
      expect(ok.status).toBe(200);
      expect(ok.headers["ratelimit"]).toBeDefined();
    }

    const blockedForgot = await request(app).post(
      "/api/auth/forgot-password/nobody-rl@example.com",
    );
    expect(blockedForgot.status).toBe(429);
    expect(blockedForgot.body.code).toBe("TOO_MANY_REQUESTS");

    // 2. Authenticated check-username limiter (limit: 30 / 1m)
    for (let i = 0; i < 30; i++) {
      const res = await request(app)
        .get("/api/user/check-username?username=free_name_rl")
        .set("Authorization", `Bearer ${alice.token}`);
      expect(res.status).toBe(200);
    }

    const blockedCheck = await request(app)
      .get("/api/user/check-username?username=free_name_rl")
      .set("Authorization", `Bearer ${alice.token}`);
    expect(blockedCheck.status).toBe(429);
    expect(blockedCheck.body.code).toBe("TOO_MANY_REQUESTS");
  });

  it("enforces RedisStore rate limits and Redis caching against live Redis when available", async () => {
    const livePrefix = `chatx-vitest-${Date.now()}:`;
    const probe = new Redis("redis://127.0.0.1:6379", {
      keyPrefix: livePrefix,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
    });
    probe.on("error", () => {});

    let connected = false;
    try {
      await probe.connect();
      await probe.ping();
      connected = true;
    } catch {
      probe.disconnect();
    }

    if (!connected) {
      return;
    }

    try {
      setRedisClientForTests(probe as never);
      process.env.RATE_LIMIT_ENABLED = "true";

      const alice = await createVerifiedUser(
        "Alice Live",
        "alice-live@example.com",
        "alicelive",
      );

      // Caching via live Redis
      const spyFind = vi.spyOn(User, "findById");
      await getMe(alice.user._id.toString());
      await getMe(alice.user._id.toString());
      expect(spyFind).toHaveBeenCalledTimes(1);

      // Rate limiting via live RedisStore Lua script
      for (let i = 0; i < 5; i++) {
        const res = await request(app).post(
          `/api/auth/forgot-password/live-${i}@example.com`,
        );
        expect(res.status).toBe(200);
      }
      const blocked = await request(app).post(
        "/api/auth/forgot-password/live-over@example.com",
      );
      expect(blocked.status).toBe(429);
      expect(blocked.body.code).toBe("TOO_MANY_REQUESTS");
    } finally {
      setRedisClientForTests(undefined);
      const keys = await probe.keys(`${livePrefix}*`).catch(() => []);
      if (keys.length > 0) {
        const stripCmd = keys.map((k) => k.slice(livePrefix.length));
        await probe.del(...stripCmd).catch(() => {});
      }
      await probe.quit().catch(() => probe.disconnect());
    }
  });
});
