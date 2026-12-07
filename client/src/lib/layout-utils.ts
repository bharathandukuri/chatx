export const XL_BREAKPOINT_PX = 1280;
export const XL_BREAKPOINT_QUERY = `(min-width: ${XL_BREAKPOINT_PX}px)`;
export const MOBILE_VIEWPORT_QUERY = "(max-width: 767px)";

/**
 * Returns true when resizing across the 1280px docked-details breakpoint in
 * either direction so open details never become an unexpected overlay or snap.
 */
export function shouldCloseDetailsOnResize(
  prevIsXl: boolean,
  nextIsXl: boolean
): boolean {
  return prevIsXl !== nextIsXl;
}

/**
 * Places Sonner toasts above the bottom bar/composer on mobile while keeping
 * desktop top-right positioning intact.
 */
export function getToasterLayoutProps(isMobile: boolean): {
  position: "bottom-center" | "top-right";
  closeButton: boolean;
  mobileOffset: { bottom: string; left: number; right: number };
  swipeDirections: ("bottom" | "left" | "right")[];
} {
  return {
    position: isMobile ? "bottom-center" : "top-right",
    closeButton: true,
    mobileOffset: {
      bottom: "calc(env(safe-area-inset-bottom, 0px) + 5rem)",
      left: 12,
      right: 12,
    },
    swipeDirections: ["bottom", "left", "right"],
  };
}
