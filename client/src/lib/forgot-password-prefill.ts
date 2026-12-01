export interface ForgotPasswordPrefillState {
  fromAccountSettings?: boolean;
  prefillEmail?: string;
}

/**
 * Resolves email prefill for /auth/forgot-password strictly from React Router state
 * for an already signed-in user's own email (ignoring URL query parameters).
 */
export function resolveForgotPasswordPrefill(params: {
  isAuthenticated: boolean;
  signedInEmail?: string | null;
  routerState: unknown;
}): string {
  if (!params.isAuthenticated) {
    return "";
  }

  const ownEmail = params.signedInEmail?.trim() ?? "";
  if (!ownEmail) {
    return "";
  }

  const stateObj =
    params.routerState && typeof params.routerState === "object"
      ? (params.routerState as Record<string, unknown>)
      : null;

  if (stateObj?.fromAccountSettings !== true) {
    return "";
  }

  if (typeof stateObj.prefillEmail === "string") {
    const candidate = stateObj.prefillEmail.trim();
    if (candidate && candidate.toLowerCase() !== ownEmail.toLowerCase()) {
      return "";
    }
  }

  return ownEmail;
}
