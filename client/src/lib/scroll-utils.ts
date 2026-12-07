import type { ChatMessage } from "./message-utils";

export const NEAR_BOTTOM_THRESHOLD_PX = 120;

export function getMessageScrollKey(
  message?: Pick<ChatMessage, "_id"> & { localId?: string }
): string | null {
  if (!message) return null;
  return message.localId || message._id || null;
}

export function isNearBottom(
  metrics: { scrollHeight: number; scrollTop: number; clientHeight: number },
  thresholdPx: number = NEAR_BOTTOM_THRESHOLD_PX
): boolean {
  const distanceFromBottom =
    metrics.scrollHeight - metrics.scrollTop - metrics.clientHeight;
  return distanceFromBottom <= thresholdPx;
}

export function computePreservedScrollTop(metrics: {
  prevScrollHeight: number;
  prevScrollTop: number;
  nextScrollHeight: number;
}): number {
  return Math.max(
    0,
    metrics.nextScrollHeight - metrics.prevScrollHeight + metrics.prevScrollTop
  );
}

export function classifyTailAppend(
  prevTailKey: string | null,
  messages: ChatMessage[],
  currentUserId?: string | null
): {
  lastKey: string | null;
  appendedPeerCount: number;
  includesOwnSend: boolean;
} {
  const lastKey =
    messages.length > 0
      ? getMessageScrollKey(messages[messages.length - 1])
      : null;

  if (!prevTailKey || !lastKey || prevTailKey === lastKey) {
    return { lastKey, appendedPeerCount: 0, includesOwnSend: false };
  }

  const prevIdx = messages.findIndex(
    (m) => getMessageScrollKey(m) === prevTailKey
  );
  if (prevIdx === -1) {
    return { lastKey, appendedPeerCount: 0, includesOwnSend: false };
  }

  const newlyAppended = messages.slice(prevIdx + 1);
  const includesOwnSend = Boolean(
    currentUserId &&
      newlyAppended.some((m) => m.senderId?._id === currentUserId)
  );
  const appendedPeerCount = newlyAppended.filter(
    (m) => !currentUserId || m.senderId?._id !== currentUserId
  ).length;

  return { lastKey, appendedPeerCount, includesOwnSend };
}
