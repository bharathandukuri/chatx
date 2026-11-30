import type { CookieOptions, Request, Response } from "express";
import { env } from "@/config/env.config";
import { parseTime } from "@/utils/date-time";

export const REFRESH_COOKIE_NAME = "refreshToken";

/**
 * Scope the refresh cookie strictly to the mounted auth prefix
 * (`/api/auth` behind the API base path/proxy, or `/auth` on direct calls).
 */
export function getRefreshCookiePath(req: Request): string {
  const basePath = env.BASE_PATH.replace(/\/+$/, "");
  if (
    basePath &&
    (req.baseUrl === basePath || req.baseUrl.startsWith(`${basePath}/`))
  ) {
    return `${basePath}/auth`;
  }
  return "/auth";
}

export function getRefreshCookieOptions(req: Request): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: getRefreshCookiePath(req),
    maxAge: parseTime(env.JWT.REFRESH_TOKEN_EXPIRES_IN),
  };
}

export function setRefreshCookie(
  req: Request,
  res: Response,
  refreshToken: string,
): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions(req));
}

export function clearRefreshCookie(req: Request, res: Response): void {
  const { maxAge: _maxAge, ...clearOptions } = getRefreshCookieOptions(req);
  res.clearCookie(REFRESH_COOKIE_NAME, clearOptions);
}
