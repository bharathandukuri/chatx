import {
  formatInboxDocumentTitle,
  type InboxBadgeSummary,
} from "./nav-utils.ts";

const EXACT_ROUTE_TITLES: Record<string, string> = {
  "/auth/login": "Sign In — ChatX",
  "/auth/register": "Create Account — ChatX",
  "/auth/forgot-password": "Forgot Password — ChatX",
  "/auth/reset-password": "Reset Password — ChatX",
  "/auth/verify-email": "Verify Email — ChatX",
  "/auth/verify-email-pending": "Check Your Inbox — ChatX",
  "/auth/verify-email-change": "Confirm Email Change — ChatX",
  "/complete-profile": "Complete Profile — ChatX",
  "/terms": "Terms of Service — ChatX",
  "/privacy": "Privacy Policy — ChatX",
  "/settings": "Settings — ChatX",
  "/settings/profile": "Profile Settings — ChatX",
  "/settings/sessions": "Sessions — ChatX",
  "/settings/account": "Account Settings — ChatX",
  "/settings/notifications": "Notification Settings — ChatX",
  "/settings/appearance": "Appearance Settings — ChatX",
  "/settings/security": "Privacy & Security — ChatX",
  "/settings/blocked": "Blocked Users — ChatX",
};

/**
 * Resolves the browser tab document title for the current route path,
 * preserving live unread badge counts on inbox chat views.
 */
export function getRouteDocumentTitle(
  pathname: string,
  inboxBadge?: Pick<InboxBadgeSummary, "count" | "displayText">
): string {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  if (normalized === "/" || normalized === "/chat" || normalized.startsWith("/chat/")) {
    return inboxBadge ? formatInboxDocumentTitle(inboxBadge) : "ChatX";
  }

  if (normalized in EXACT_ROUTE_TITLES) {
    return EXACT_ROUTE_TITLES[normalized];
  }

  if (normalized.startsWith("/settings/")) {
    return "Settings — ChatX";
  }

  return "Page Not Found — ChatX";
}
