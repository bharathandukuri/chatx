export type ConnectionBannerInput = {
  isAuthenticated: boolean;
  isNavigatorOnline: boolean;
  socketConnected: boolean;
  hasEverConnected: boolean;
  hasConnectError: boolean;
};

export type ConnectionBannerState = {
  visible: boolean;
  message: string;
};

/**
 * Computes visibility and copy for the global reconnection banner without
 * flashing during healthy initial socket connection.
 */
export function resolveConnectionBannerState(
  input: ConnectionBannerInput
): ConnectionBannerState {
  if (!input.isAuthenticated) {
    return { visible: false, message: "" };
  }

  if (!input.isNavigatorOnline) {
    return {
      visible: true,
      message: "You're offline. Reconnecting…",
    };
  }

  if (!input.socketConnected && (input.hasEverConnected || input.hasConnectError)) {
    return {
      visible: true,
      message: "You're offline. Reconnecting…",
    };
  }

  return { visible: false, message: "" };
}
