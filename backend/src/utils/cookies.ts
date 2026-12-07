import type { CookieOptions, Response } from "express";
import { env } from "@/config/env.config";
import { parseTime } from "@/utils/date-time";

export const REFRESH_COOKIE_NAME = "refreshToken";

/**
 * Scope the refresh cookie strictly to the configured API auth prefix (`/api/auth`).
 */
export function getRefreshCookiePath(): string {
  const basePath = env.BASE_PATH.replace(/\/+$/, "");
  return basePath ? `${basePath}/auth` : "/api/auth";
}

export function getRefreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: getRefreshCookiePath(),
    maxAge: parseTime(env.JWT.REFRESH_TOKEN_EXPIRES_IN),
  };
}

export function setRefreshCookie(
  _req: unknown,
  res: Response,
  refreshToken: string,
): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
}

export function clearRefreshCookie(_req: unknown, res: Response): void {
  const { maxAge: _maxAge, ...clearOptions } = getRefreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE_NAME, clearOptions);
}
