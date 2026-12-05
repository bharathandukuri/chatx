export const XL_BREAKPOINT_PX = 1280;
export const XL_BREAKPOINT_QUERY = `(min-width: ${XL_BREAKPOINT_PX}px)`;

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
