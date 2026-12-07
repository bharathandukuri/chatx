import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

function getRouteSectionKey(pathname: string): string {
  if (pathname === "/chat" || pathname.startsWith("/chat/")) {
    return "/chat";
  }
  return pathname;
}

/**
 * Moves focus to the primary page heading (`main h1` / `h1`) or `<main>` region
 * after route transitions between screens, without stealing initial load focus
 * or firing when switching conversations inside `/chat/:id`.
 */
export function useRouteFocus(): void {
  const { pathname } = useLocation();
  const prevKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const nextKey = getRouteSectionKey(pathname);
    if (prevKeyRef.current === null) {
      prevKeyRef.current = nextKey;
      return;
    }

    if (prevKeyRef.current === nextKey) {
      return;
    }
    prevKeyRef.current = nextKey;

    const rafId = window.requestAnimationFrame(() => {
      const target =
        document.querySelector<HTMLElement>("main h1") ??
        document.querySelector<HTMLElement>("h1") ??
        document.querySelector<HTMLElement>("main");

      if (!target) return;
      if (!target.hasAttribute("tabindex")) {
        target.setAttribute("tabindex", "-1");
      }
      target.focus({ preventScroll: true });
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [pathname]);
}
