import { useEffect, useRef, type RefObject } from "react";
import {
  getFocusableElements,
  getWrappedFocusIndex,
  isInsideExternalDialog,
} from "@/lib/focus-trap";

type UseModalFocusTrapOptions = {
  active: boolean;
  containerRef: RefObject<HTMLElement | null>;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
};

/**
 * Traps keyboard Tab navigation inside a modal drawer while open, handles
 * Escape dismissal, and returns focus to the opening trigger when closed.
 */
export function useModalFocusTrap({
  active,
  containerRef,
  restoreFocusRef,
  onClose,
}: UseModalFocusTrapOptions) {
  const wasActiveRef = useRef(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!active) {
      if (wasActiveRef.current) {
        wasActiveRef.current = false;
        const prev = previousFocusRef.current;
        previousFocusRef.current = null;
        const canRestorePrev =
          prev &&
          prev.isConnected &&
          prev !== document.body &&
          !prev.closest('[role="menu"]');
        const target = canRestorePrev ? prev : (restoreFocusRef?.current ?? null);
        if (target && target.isConnected) {
          requestAnimationFrame(() => target.focus());
        }
      }
      return;
    }

    wasActiveRef.current = true;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const frameId = requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;
      if (container.contains(document.activeElement)) return;
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      const container = containerRef.current;
      if (!container || event.defaultPrevented) return;
      if (isInsideExternalDialog(event.target, container)) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      const currentIndex = activeEl ? focusables.indexOf(activeEl) : -1;
      const wrappedIndex = getWrappedFocusIndex({
        count: focusables.length,
        currentIndex,
        shiftKey: event.shiftKey,
      });

      if (wrappedIndex !== null) {
        event.preventDefault();
        focusables[wrappedIndex].focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [active, containerRef, restoreFocusRef]);
}
