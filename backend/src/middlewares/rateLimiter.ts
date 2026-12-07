import rateLimit, {
  ipKeyGenerator,
  MemoryStore,
  type ClientRateLimitInfo,
  type IncrementResponse,
  type Options,
  type Store,
} from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";
import type Redis from "ioredis";
import { env } from "@/config/env.config";
import { getRedisClient, isRedisReady } from "@/config/redis.config";
import { ERROR_CODES, TooManyRequestsError } from "@/utils/app-error";

interface LimiterOptions {
  name: string;
  windowMs: number;
  limit: number;
  message: string;
  keyByUser?: boolean;
}

function isRateLimitEnabled(): boolean {
  const raw = process.env.RATE_LIMIT_ENABLED ?? String(env.RATE_LIMIT_ENABLED);
  return raw.toLowerCase() === "true";
}

/**
 * Adaptive express-rate-limit Store that backs counters with Redis via
 * `rate-limit-redis` whenever Redis is connected, and degrades safely to
 * an in-process MemoryStore when Redis is unconfigured or unavailable.
 */
export class DynamicRateLimitStore implements Store {
  public readonly localKeys = false;
  private readonly memoryStore = new MemoryStore();
  private redisStore: RedisStore | null = null;
  private boundClient: Redis | null = null;
  private initPromise: Promise<void> | null = null;
  private options?: Options;
  private readonly storeName: string;

  constructor(storeName: string) {
    this.storeName = storeName;
  }

  init(options: Options): void {
    this.options = options;
    this.memoryStore.init(options);
  }

  private async getActiveRedisStore(): Promise<RedisStore | null> {
    const client = getRedisClient();
    if (!client || !isRedisReady() || !this.options) {
      return null;
    }

    if (this.redisStore && this.boundClient === client) {
      if (this.initPromise) {
        await this.initPromise;
      }
      return this.redisStore;
    }

    const store = new RedisStore({
      prefix: "v1:rl:",
      sendCommand: (command: string, ...args: string[]) =>
        client.call(command, ...args) as Promise<RedisReply>,
    });

    this.boundClient = client;
    this.redisStore = store;
    this.initPromise = Promise.resolve(store.init(this.options)).catch((err) => {
      if (this.redisStore === store) {
        this.redisStore = null;
        this.boundClient = null;
      }
      throw err;
    });

    try {
      await this.initPromise;
      return this.redisStore;
    } catch {
      return null;
    }
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const redisStore = await this.getActiveRedisStore();
    if (redisStore) {
      try {
        return await redisStore.get(key);
      } catch {
        // fall through to memory
      }
    }
    return this.memoryStore.get(key);
  }

  async increment(key: string): Promise<IncrementResponse> {
    const redisStore = await this.getActiveRedisStore();
    if (redisStore) {
      try {
        return await redisStore.increment(key);
      } catch {
        // fall through to memory
      }
    }
    return this.memoryStore.increment(key);
  }

  async decrement(key: string): Promise<void> {
    const redisStore = await this.getActiveRedisStore();
    if (redisStore) {
      try {
        await redisStore.decrement(key);
        return;
      } catch {
        // fall through to memory
      }
    }
    await this.memoryStore.decrement(key);
  }

  async resetKey(key: string): Promise<void> {
    const redisStore = await this.getActiveRedisStore();
    if (redisStore) {
      try {
        await redisStore.resetKey(key);
      } catch {
        // continue resetting memory too
      }
    }
    await this.memoryStore.resetKey(key);
  }

  async resetAll(): Promise<void> {
    await this.memoryStore.resetAll();
  }
}

export function createEndpointRateLimiter({
  name,
  windowMs,
  limit,
  message,
  keyByUser = false,
}: LimiterOptions) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    store: new DynamicRateLimitStore(name),
    keyGenerator: (req) => {
      if (keyByUser && req.user?._id) {
        return `${name}:user:${req.user._id.toString()}`;
      }
      return `${name}:ip:${ipKeyGenerator(req.ip || "127.0.0.1")}`;
    },
    skip: () => !isRateLimitEnabled(),
    handler: (_req, _res, next) => {
      next(new TooManyRequestsError(message, ERROR_CODES.TOO_MANY_REQUESTS));
    },
  });
}

// Baseline safety net for all /api/* routes
export const globalApiLimiter = createEndpointRateLimiter({
  name: "api-global",
  windowMs: 60 * 1000,
  limit: 300,
  keyByUser: true,
  message: "Too many API requests. Please slow down.",
});

// Authentication & security endpoints
export const loginLimiter = createEndpointRateLimiter({
  name: "auth-login",
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many login attempts. Please try again later.",
});

export const registerLimiter = createEndpointRateLimiter({
  name: "auth-register",
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many registration attempts. Please try again later.",
});

export const forgotPasswordLimiter = createEndpointRateLimiter({
  name: "auth-forgot-password",
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: "Too many password reset requests. Please try again later.",
});

export const resetPasswordLimiter = createEndpointRateLimiter({
  name: "auth-reset-password",
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many password reset attempts. Please try again later.",
});

export const resendVerificationLimiter = createEndpointRateLimiter({
  name: "auth-resend-verification",
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: "Too many verification resend attempts. Please try again later.",
});

export const twoFactorLimiter = createEndpointRateLimiter({
  name: "auth-2fa",
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyByUser: true,
  message: "Too many two-factor authentication attempts. Please try again later.",
});

export const refreshLimiter = createEndpointRateLimiter({
  name: "auth-refresh",
  windowMs: 15 * 60 * 1000,
  limit: 60,
  keyByUser: true,
  message: "Too many token or session refresh requests. Please try again later.",
});

// User & discovery endpoints
export const checkUsernameLimiter = createEndpointRateLimiter({
  name: "user-check-username",
  windowMs: 60 * 1000,
  limit: 30,
  keyByUser: true,
  message: "Too many username availability checks. Please slow down.",
});

export const searchLimiter = createEndpointRateLimiter({
  name: "user-search",
  windowMs: 60 * 1000,
  limit: 60,
  keyByUser: true,
  message: "Too many search requests. Please slow down.",
});

export const userReadLimiter = createEndpointRateLimiter({
  name: "user-read",
  windowMs: 60 * 1000,
  limit: 120,
  keyByUser: true,
  message: "Too many profile requests. Please slow down.",
});

export const uploadWriteLimiter = createEndpointRateLimiter({
  name: "user-upload-write",
  windowMs: 5 * 60 * 1000,
  limit: 20,
  keyByUser: true,
  message: "Too many profile or media upload attempts. Please wait a moment.",
});

export const sensitiveActionLimiter = createEndpointRateLimiter({
  name: "user-sensitive",
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyByUser: true,
  message: "Too many account security or safety actions. Please try again later.",
});

// Conversation endpoints
export const conversationReadLimiter = createEndpointRateLimiter({
  name: "conv-read",
  windowMs: 60 * 1000,
  limit: 120,
  keyByUser: true,
  message: "Too many conversation requests. Please slow down.",
});

export const conversationWriteLimiter = createEndpointRateLimiter({
  name: "conv-write",
  windowMs: 60 * 1000,
  limit: 40,
  keyByUser: true,
  message: "Too many conversation updates. Please slow down.",
});

// Message & attachment endpoints
export const messageReadLimiter = createEndpointRateLimiter({
  name: "msg-read",
  windowMs: 60 * 1000,
  limit: 180,
  keyByUser: true,
  message: "Too many message history requests. Please slow down.",
});

export const messageSendLimiter = createEndpointRateLimiter({
  name: "msg-send",
  windowMs: 60 * 1000,
  limit: 60,
  keyByUser: true,
  message: "You are sending messages too quickly. Please slow down.",
});

export const messageActionLimiter = createEndpointRateLimiter({
  name: "msg-action",
  windowMs: 60 * 1000,
  limit: 90,
  keyByUser: true,
  message: "Too many message actions. Please slow down.",
});

// Session management & uploads serving
export const sessionLimiter = createEndpointRateLimiter({
  name: "session-manage",
  windowMs: 60 * 1000,
  limit: 60,
  keyByUser: true,
  message: "Too many session management requests. Please slow down.",
});

export const uploadsReadLimiter = createEndpointRateLimiter({
  name: "uploads-read",
  windowMs: 60 * 1000,
  limit: 600,
  message: "Too many media download requests. Please slow down.",
});
