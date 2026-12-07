export type ParsedDeviceType = "desktop" | "mobile" | "tablet";

export interface ParsedSessionDevice {
  browser: string;
  os: string;
  deviceType: ParsedDeviceType;
  label: string;
}

function normalizeDeviceType(rawDevice?: string): ParsedDeviceType {
  const lower = (rawDevice ?? "").toLowerCase();
  if (lower.includes("tablet") || lower.includes("ipad")) return "tablet";
  if (lower.includes("mobile") || lower.includes("phone")) return "mobile";
  return "desktop";
}

function parseBrowserFromUa(ua: string): string | null {
  if (!ua.trim()) return null;

  const patterns: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
    [/EdgA?\/(\d+(?:\.\d+)?)/i, (m) => `Edge ${m[1]}`],
    [/OPR\/(\d+(?:\.\d+)?)/i, (m) => `Opera ${m[1]}`],
    [/SamsungBrowser\/(\d+(?:\.\d+)?)/i, (m) => `Samsung Internet ${m[1]}`],
    [/Firefox\/(\d+(?:\.\d+)?)/i, (m) => `Firefox ${m[1]}`],
    [/FxiOS\/(\d+(?:\.\d+)?)/i, (m) => `Firefox ${m[1]}`],
    [/CriOS\/(\d+(?:\.\d+)?)/i, (m) => `Chrome ${m[1]}`],
    [/HeadlessChrome\/(\d+(?:\.\d+)?)/i, (m) => `Chrome ${m[1]}`],
    [/Chrome\/(\d+(?:\.\d+)?)/i, (m) => `Chrome ${m[1]}`],
    [/Version\/(\d+(?:\.\d+)?).*Safari\//i, (m) => `Safari ${m[1]}`],
    [/Safari\//i, () => "Safari"],
    [/curl\/([\d.]+)/i, (m) => `curl ${m[1]}`],
  ];

  for (const [regex, format] of patterns) {
    const match = ua.match(regex);
    if (match) return format(match);
  }
  return null;
}

function parseOsFromUa(ua: string): string | null {
  if (!ua.trim()) return null;

  if (/iPad|iPhone|iPod/i.test(ua)) {
    const iosMatch = ua.match(/OS (\d+[_\d]*)/i);
    const version = iosMatch?.[1]?.replace(/_/g, ".") ?? "";
    const isIpad = /iPad/i.test(ua);
    return `${isIpad ? "iPadOS" : "iOS"}${version ? ` ${version.split(".").slice(0, 2).join(".")}` : ""}`;
  }
  if (/Android/i.test(ua)) {
    const match = ua.match(/Android\s+(\d+(?:\.\d+)?)/i);
    return match ? `Android ${match[1]}` : "Android";
  }
  if (/Windows NT 10\.0/i.test(ua)) return "Windows 10/11";
  if (/Windows NT 6\.3/i.test(ua)) return "Windows 8.1";
  if (/Windows NT 6\.1/i.test(ua)) return "Windows 7";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Mac OS X|Macintosh/i.test(ua)) {
    const match = ua.match(/Mac OS X (\d+[_\d.]*)/i);
    const ver = match?.[1]?.replace(/_/g, ".")?.split(".").slice(0, 2).join(".");
    return ver ? `macOS ${ver}` : "macOS";
  }
  if (/CrOS/i.test(ua)) return "ChromeOS";
  if (/Linux|Ubuntu|Fedora/i.test(ua)) return "Linux";
  return null;
}

function parseDeviceTypeFromUa(ua: string): ParsedDeviceType | null {
  if (!ua.trim()) return null;
  if (/iPad|Tablet|PlayBook|Silk|(?:Android(?!.*Mobile))/i.test(ua)) {
    return "tablet";
  }
  if (/iPhone|iPod|Mobile|Windows Phone|BlackBerry|Opera Mini|IEMobile/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

/**
 * Extracts a clean, user-friendly browser, OS, and device type from a raw
 * User-Agent string with fallback to server-stored metadata. Never returns
 * raw unparsed UA strings.
 */
export function parseSessionDevice(
  userAgent?: string | null,
  fallback?: { browser?: string; os?: string; device?: string }
): ParsedSessionDevice {
  const ua = (userAgent ?? "").trim();
  const parsedBrowser = parseBrowserFromUa(ua);
  const parsedOs = parseOsFromUa(ua);
  const parsedDevice = parseDeviceTypeFromUa(ua);

  const browser =
    parsedBrowser ||
    fallback?.browser?.trim() ||
    "Unknown browser";
  const os = parsedOs || fallback?.os?.trim() || "Unknown OS";
  const deviceType = parsedDevice ?? normalizeDeviceType(fallback?.device);

  const label = os === "Unknown OS" ? browser : `${browser} on ${os}`;
  return {
    browser,
    os,
    deviceType,
    label,
  };
}

/**
 * Formats a session activity timestamp cleanly as a relative string.
 */
export function formatRelativeSessionTime(
  dateValue?: string | Date | null,
  nowMs: number = Date.now()
): string {
  if (!dateValue) return "Unknown";
  const timeMs = new Date(dateValue).getTime();
  if (!Number.isFinite(timeMs)) return "Unknown";

  const seconds = Math.max(0, Math.floor((nowMs - timeMs) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}
