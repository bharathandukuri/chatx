export const MAX_REACTION_EMOJI_LENGTH = 32;

const graphemeSegmenter = new Intl.Segmenter("en", {
  granularity: "grapheme",
});

const DISALLOWED_WHITESPACE_OR_FORMAT = /[\s\u200B\u200C\u2060\uFEFF]/;
const RGI_EMOJI_PATTERN = /^\p{RGI_Emoji}$/v;
const SINGLE_EMOJI_FALLBACK_PATTERN =
  /^(?:\p{Extended_Pictographic}|\p{Emoji_Presentation})(?:\uFE0F|\uFE0E)?$/u;

/**
 * Validates that a reaction payload contains exactly one visual emoji grapheme
 * cluster (including skin-tone modifiers, flags, keycaps, and ZWJ sequences)
 * with no surrounding whitespace, text, or multiple emojis.
 */
export function isSingleValidEmoji(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length > MAX_REACTION_EMOJI_LENGTH) {
    return false;
  }
  if (DISALLOWED_WHITESPACE_OR_FORMAT.test(value)) {
    return false;
  }

  const segments = Array.from(
    graphemeSegmenter.segment(value),
    (segment) => segment.segment,
  );
  if (segments.length !== 1) {
    return false;
  }

  const grapheme = segments[0];
  if (RGI_EMOJI_PATTERN.test(grapheme)) {
    return true;
  }
  if (/\p{L}|\p{N}/u.test(grapheme)) {
    return false;
  }
  return SINGLE_EMOJI_FALLBACK_PATTERN.test(grapheme);
}
