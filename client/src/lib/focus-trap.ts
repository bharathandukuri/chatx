const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

/**
 * Pure helper computing the next wrapped focus index on Tab / Shift+Tab.
 */
export function getWrappedFocusIndex(options: {
  count: number;
  currentIndex: number;
  shiftKey: boolean;
}): number | null {
  const { count, currentIndex, shiftKey } = options;
  if (count <= 0) return null;

  if (shiftKey) {
    if (currentIndex <= 0 || currentIndex >= count) {
      return count - 1;
    }
    return null;
  }

  if (currentIndex === count - 1 || currentIndex < 0) {
    return 0;
  }
  return null;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  ).filter((el) => {
    if (el.closest("[inert]")) return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  });
}

export function isInsideExternalDialog(
  target: EventTarget | null,
  container: HTMLElement
): boolean {
  if (!(target instanceof Element)) return false;
  if (container.contains(target)) return false;
  return Boolean(
    target.closest('[role="alertdialog"], [role="dialog"]')
  );
}
