export interface ResolveApiBaseUrlOptions {
  isDev?: boolean;
  onLegacyWarning?: (message: string) => void;
}

const DEFAULT_API_BASE_URL = "/api";

/**
 * Normalize `VITE_BACKEND_URL` into a valid API base URL without trailing
 * slashes. Treats an absolute URL with no path segment (e.g.
 * `http://localhost:8000`) as a stale legacy config value: logs a clear error
 * in development and appends `/api` so requests still succeed.
 */
export function resolveApiBaseUrl(
  rawValue?: string | null,
  options?: ResolveApiBaseUrlOptions
): string {
  const trimmed = (rawValue ?? "").trim().replace(/\/+$/, "");

  if (!trimmed) {
    return DEFAULT_API_BASE_URL;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.pathname === "/" || parsed.pathname === "") {
        if (options?.isDev) {
          const warn = options.onLegacyWarning ?? console.error;
          warn(
            `[ChatX] Stale VITE_BACKEND_URL="${rawValue}" detected. The backend API now lives strictly under "/api". Update client/.env to VITE_BACKEND_URL=/api and restart Vite. Automatically falling back to "${trimmed}/api".`
          );
        }
        return `${trimmed}/api`;
      }
      return trimmed;
    } catch {
      return DEFAULT_API_BASE_URL;
    }
  }

  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

/**
 * Return the backend server origin (`protocol//host`) when configured with an
 * absolute URL, or `""` for same-origin deployments (e.g. `"/api"`).
 */
export function resolveServerOrigin(apiBaseUrl: string): string {
  if (!apiBaseUrl || apiBaseUrl.startsWith("/")) {
    return "";
  }
  try {
    return new URL(apiBaseUrl).origin;
  } catch {
    return "";
  }
}

/**
 * Return the Socket.IO target origin (`undefined` when same-origin via proxy
 * or nginx, or `protocol//host` for explicit cross-origin URLs).
 */
export function resolveSocketOrigin(apiBaseUrl: string): string | undefined {
  const origin = resolveServerOrigin(apiBaseUrl);
  return origin || undefined;
}

/**
 * Resolve an uploaded media URL against the configured backend origin while
 * leaving external `https:`, `http:`, `blob:`, and `data:` URLs untouched.
 */
export function resolveUploadUrl(
  url: string | null | undefined,
  apiBaseUrl: string
): string | undefined {
  if (!url) return undefined;
  if (/^(https?:|blob:|data:)/i.test(url)) {
    return url;
  }
  const normalizedPath = url.startsWith("/") ? url : `/${url}`;
  const origin = resolveServerOrigin(apiBaseUrl);
  return origin ? `${origin}${normalizedPath}` : normalizedPath;
}

const viteEnv = import.meta.env as
  | { VITE_BACKEND_URL?: string; DEV?: boolean }
  | undefined;

const API_BASE_URL = resolveApiBaseUrl(viteEnv?.VITE_BACKEND_URL, {
  isDev: Boolean(viteEnv?.DEV),
});

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function getSocketOrigin(): string | undefined {
  return resolveSocketOrigin(API_BASE_URL);
}

export function getUploadUrl(url?: string | null): string | undefined {
  return resolveUploadUrl(url, API_BASE_URL);
}
