export const CHATX_EMOJIBASE_URL = "/emoji";
export const CHATX_EMOJI_LOCALE = "en";

export type HandleEmojiSelectOptions = {
  emoji: string;
  onSelect: (emoji: string) => void;
  closeOnSelect?: boolean;
  onClose?: () => void;
};

/**
 * Routes a picked emoji through the caller's handler and closes the host
 * overlay only when closeOnSelect is enabled (true for reactions, false for composer).
 */
export function handleEmojiPickerSelect({
  emoji,
  onSelect,
  closeOnSelect = true,
  onClose,
}: HandleEmojiSelectOptions): void {
  onSelect(emoji);
  if (closeOnSelect) {
    onClose?.();
  }
}

/**
 * Computes responsive Frimousse grid columns so emoji buttons preserve >= 40px
 * desktop and >= 44px mobile touch targets without overflowing 320px/390px viewports.
 */
export function getEmojiPickerColumns(viewportWidth: number): number {
  if (viewportWidth >= 768) return 8;
  if (viewportWidth >= 376) return 7;
  return 6;
}

export type SafeResolverCallbacks<T> = {
  resolve: (
    locale: string,
    options: { signal?: AbortSignal }
  ) => T | Promise<T>;
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
};

/**
 * Wraps emoji data loading to expose failures cleanly to UI retry controls
 * instead of silently hanging in a perpetual loading state.
 */
export async function runEmojiDataResolve<T>(
  locale: string,
  options: { signal?: AbortSignal },
  { resolve, onSuccess, onError }: SafeResolverCallbacks<T>
): Promise<T> {
  try {
    const result = await Promise.resolve(resolve(locale, options));
    if (!options.signal?.aborted) {
      onSuccess?.();
    }
    return result;
  } catch (error) {
    if (!options.signal?.aborted) {
      onError?.(error);
    }
    throw error;
  }
}
