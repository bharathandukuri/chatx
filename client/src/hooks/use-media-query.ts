import { useCallback, useSyncExternalStore } from "react";
import { XL_BREAKPOINT_QUERY } from "@/lib/layout-utils";

/**
 * Subscribes to a CSS media query cleanly across mounts and window resizes.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (typeof window === "undefined") return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onStoreChange);
      return () => mql.removeEventListener("change", onStoreChange);
    },
    [query]
  );

  const getSnapshot = () =>
    typeof window !== "undefined" ? window.matchMedia(query).matches : false;

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

export function useIsXlViewport(): boolean {
  return useMediaQuery(XL_BREAKPOINT_QUERY);
}

export function useIsTouchDevice(): boolean {
  return useMediaQuery("(pointer: coarse)");
}

export function useIsMobileViewport(): boolean {
  return useMediaQuery("(max-width: 767px)");
}
