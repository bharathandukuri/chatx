export type ActiveMediaEntry = {
  id: string;
  pause: () => void;
};

let activeEntry: ActiveMediaEntry | null = null;

/**
 * Registers a media element as the sole active player, pausing any other
 * currently playing audio or video instance cleanly without triggering
 * global React state re-renders.
 */
export function registerActiveMedia(id: string, pause: () => void): () => void {
  if (activeEntry && activeEntry.id !== id) {
    try {
      activeEntry.pause();
    } catch {
      // Ignore pause errors if the previous media element was detached
    }
  }

  const nextEntry: ActiveMediaEntry = { id, pause };
  activeEntry = nextEntry;

  return () => {
    if (activeEntry === nextEntry) {
      activeEntry = null;
    }
  };
}

/**
 * Releases the active media slot only if `id` is currently the active owner.
 */
export function releaseActiveMedia(id: string): void {
  if (activeEntry?.id === id) {
    activeEntry = null;
  }
}

export function getActiveMediaId(): string | null {
  return activeEntry?.id ?? null;
}

export function resetActiveMediaForTests(): void {
  activeEntry = null;
}
