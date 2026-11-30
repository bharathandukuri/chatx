import rateLimit from "express-rate-limit";
import { env } from "@/config/env.config";
import { ERROR_CODES, TooManyRequestsError } from "@/utils/app-error";

interface AuthRateLimiterOptions {
  windowMs: number;
  limit: number;
  message: string;
}

function createAuthRateLimiter({
  windowMs,
  limit,
  message,
}: AuthRateLimiterOptions) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () =>
      (process.env.RATE_LIMIT_ENABLED ?? String(env.RATE_LIMIT_ENABLED)).toLowerCase() !==
      "true",
    handler: (_req, _res, next) => {
      next(new TooManyRequestsError(message, ERROR_CODES.TOO_MANY_REQUESTS));
    },
  });
}

export const loginLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many login attempts. Please try again later.",
});

export const registerLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many registration attempts. Please try again later.",
});

export const forgotPasswordLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: "Too many password reset requests. Please try again later.",
});

export const resetPasswordLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many password reset attempts. Please try again later.",
});

export const resendVerificationLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: "Too many verification resend attempts. Please try again later.",
});

export const twoFactorLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many two-factor authentication attempts. Please try again later.",
});

export const checkUsernameLimiter = createAuthRateLimiter({
  windowMs: 60 * 1000,
  limit: 30,
  message: "Too many username availability checks. Please slow down.",
});
