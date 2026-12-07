type EmojiLabelLookupFn = (emoji: string) => string | undefined;

let activeLookup: EmojiLabelLookupFn | null = null;
let loadedVersion = 0;
const subscribers = new Set<() => void>();

/**
 * Registers a synchronous label resolver (populated when the lazy Frimousse
 * chunk loads) without bundling Frimousse into the initial main chunk.
 */
export function registerEmojiLabelLookup(fn: EmojiLabelLookupFn | null): void {
  activeLookup = fn;
}

/**
 * Queries the currently loaded emoji dictionary for an emoji's localized name.
 * Returns undefined before the dataset has loaded cleanly.
 */
export function lookupLoadedEmojiLabel(emoji: string): string | undefined {
  return activeLookup?.(emoji);
}

/**
 * Marks the emoji dictionary as updated/ready so subscribed reaction badges
 * upgrade fallback "emoji" labels synchronously once Frimousse finishes fetching.
 */
export function notifyEmojiDataReady(): void {
  loadedVersion += 1;
  for (const listener of subscribers) {
    listener();
  }
}

export function subscribeEmojiDataReady(listener: () => void): () => void {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}

export function getEmojiDataVersion(): number {
  return loadedVersion;
}

/**
 * Resets lookup state cleanly inside isolated unit tests.
 */
export function resetEmojiLookupForTests(): void {
  activeLookup = null;
  loadedVersion = 0;
}
