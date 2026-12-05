import { getUserDisplayName, normalizeSocketMessage } from "./chat-utils.ts";
import type {
  ConversationMessages,
  MessageReaction,
  PopulatedMessage,
  PublicUser,
} from "../types/chat.ts";

export const QUICK_REACTION_EMOJIS = [
  "👍",
  "❤️",
  "😂",
  "😮",
  "😢",
  "🙏",
] as const;

const ACCESSIBLE_EMOJI_LABELS: Record<string, string> = {
  "👍": "thumbs up",
  "👍🏽": "thumbs up",
  "❤️": "heart",
  "😂": "laughing",
  "😮": "surprised",
  "😢": "crying",
  "🙏": "folded hands",
  "🔥": "fire",
  "🎉": "party popper",
  "👀": "eyes",
  "🚀": "rocket",
  "😍": "heart eyes",
  "🥰": "smiling face with hearts",
  "🤣": "rolling on the floor laughing",
  "😭": "loudly crying",
  "👏": "clapping hands",
  "💯": "hundred points",
  "💔": "broken heart",
  "❤️‍🔥": "heart on fire",
  "👍🏻": "thumbs up",
  "👍🏾": "thumbs up",
};

export type ReactionDetailEntry = {
  key: string;
  userId: string;
  user: PublicUser | null;
  name: string;
  emoji: string;
  isOwn: boolean;
};

export type ReactionGroup = {
  emoji: string;
  accessibleLabel: string;
  count: number;
  entries: ReactionDetailEntry[];
  hasOwn: boolean;
};

export type ReactionTab = {
  id: string;
  label: string;
  accessibleLabel: string;
  count: number;
  entries: ReactionDetailEntry[];
};

export type ReactionChipSummary = {
  totalCount: number;
  showCount: boolean;
  ownEmoji: string | null;
  topEmojis: string[];
  groups: ReactionGroup[];
  allEntries: ReactionDetailEntry[];
  tabs: ReactionTab[];
  ariaLabel: string;
};

export type ActiveReactionOp = {
  opId: number;
  baseReactions: MessageReaction[];
  baseUpdatedAt: Date | string;
  pendingEmoji: string;
  currentUser: PublicUser;
};

export type ReactionOpRegistry = {
  nextOpId: number;
  pending: Map<string, ActiveReactionOp>;
};

export function createReactionOpRegistry(): ReactionOpRegistry {
  return { nextOpId: 0, pending: new Map() };
}

/**
 * Returns a concise human-readable screen-reader name for a reaction emoji
 * without pulling the full lazy-loaded emoji picker dictionary into the main bundle.
 */
export function getEmojiAccessibleLabel(
  emoji: string,
  keywordHint?: string
): string {
  if (ACCESSIBLE_EMOJI_LABELS[emoji]) {
    return ACCESSIBLE_EMOJI_LABELS[emoji];
  }
  const normalizedHint = keywordHint?.trim();
  if (normalizedHint) {
    const words = normalizedHint.split(/\s+/).slice(0, 3).join(" ");
    if (words) return words;
  }
  return emoji;
}

export function extractReactionUser(
  rawUserId: MessageReaction["userId"] | string | null | undefined
): { userId: string; user: PublicUser | null } {
  if (!rawUserId) {
    return { userId: "", user: null };
  }
  if (typeof rawUserId === "string") {
    return { userId: rawUserId, user: null };
  }
  return {
    userId: rawUserId._id ? String(rawUserId._id) : "",
    user: rawUserId,
  };
}

/**
 * Summarizes message reactions using one-reaction-per-user semantics, ordering
 * emoji groups by descending count (tie-broken by earliest appearance) and
 * building Messenger-style chip counts, tabs, and screen-reader labels.
 */
export function summarizeMessageReactions(
  reactions: MessageReaction[] | undefined,
  currentUserId?: string
): ReactionChipSummary {
  if (!reactions || reactions.length === 0) {
    return {
      totalCount: 0,
      showCount: false,
      ownEmoji: null,
      topEmojis: [],
      groups: [],
      allEntries: [],
      tabs: [],
      ariaLabel: "",
    };
  }

  // Enforce latest-wins per known userId cleanly in case pre-migration records exist
  const latestByUser = new Map<string, MessageReaction>();
  const orderedKeys: string[] = [];

  reactions.forEach((entry, idx) => {
    if (!entry?.emoji) return;
    const { userId } = extractReactionUser(entry.userId);
    const dedupeKey = userId ? `user:${userId}` : `deleted:${idx}`;
    if (!latestByUser.has(dedupeKey)) {
      orderedKeys.push(dedupeKey);
    }
    latestByUser.set(dedupeKey, entry);
  });

  const groupMap = new Map<
    string,
    {
      emoji: string;
      firstOrder: number;
      entries: ReactionDetailEntry[];
      hasOwn: boolean;
    }
  >();

  let ownEmoji: string | null = null;
  const nonOwnEntries: ReactionDetailEntry[] = [];
  let ownEntry: ReactionDetailEntry | null = null;

  orderedKeys.forEach((dedupeKey, orderIdx) => {
    const raw = latestByUser.get(dedupeKey);
    if (!raw?.emoji) return;
    const { userId, user } = extractReactionUser(raw.userId);
    const isOwn = Boolean(currentUserId && userId && userId === currentUserId);
    const detailEntry: ReactionDetailEntry = {
      key: dedupeKey,
      userId,
      user,
      name: getUserDisplayName(user),
      emoji: raw.emoji,
      isOwn,
    };

    if (isOwn) {
      ownEmoji = raw.emoji;
      ownEntry = detailEntry;
    } else {
      nonOwnEntries.push(detailEntry);
    }

    const existing = groupMap.get(raw.emoji);
    if (existing) {
      existing.entries.push(detailEntry);
      if (isOwn) existing.hasOwn = true;
    } else {
      groupMap.set(raw.emoji, {
        emoji: raw.emoji,
        firstOrder: orderIdx,
        entries: [detailEntry],
        hasOwn: isOwn,
      });
    }
  });

  const groups: ReactionGroup[] = Array.from(groupMap.values())
    .sort((a, b) => {
      if (b.entries.length !== a.entries.length) {
        return b.entries.length - a.entries.length;
      }
      return a.firstOrder - b.firstOrder;
    })
    .map((group) => ({
      emoji: group.emoji,
      accessibleLabel: getEmojiAccessibleLabel(group.emoji),
      count: group.entries.length,
      entries: group.hasOwn
        ? [
            ...group.entries.filter((e) => e.isOwn),
            ...group.entries.filter((e) => !e.isOwn),
          ]
        : group.entries,
      hasOwn: group.hasOwn,
    }));

  const allEntries = ownEntry ? [ownEntry, ...nonOwnEntries] : nonOwnEntries;
  const totalCount = allEntries.length;

  if (totalCount === 0) {
    return {
      totalCount: 0,
      showCount: false,
      ownEmoji: null,
      topEmojis: [],
      groups: [],
      allEntries: [],
      tabs: [],
      ariaLabel: "",
    };
  }

  const topEmojis = groups.slice(0, 3).map((g) => g.emoji);
  const showCount = totalCount > 1;
  const tabs: ReactionTab[] = [
    {
      id: "all",
      label: "All",
      accessibleLabel: `All ${totalCount}`,
      count: totalCount,
      entries: allEntries,
    },
    ...groups.map((g) => ({
      id: g.emoji,
      label: g.emoji,
      accessibleLabel: `${g.accessibleLabel} ${g.count}`,
      count: g.count,
      entries: g.entries,
    })),
  ];

  const breakdownText = groups
    .map((g) => `${g.accessibleLabel} ${g.count}`)
    .join(", ");
  const ownSuffix = ownEmoji
    ? `. You reacted with ${getEmojiAccessibleLabel(ownEmoji)}`
    : "";
  const ariaLabel = `Reactions: ${breakdownText}${ownSuffix}. Open details`;

  return {
    totalCount,
    showCount,
    ownEmoji,
    topEmojis,
    groups,
    allEntries,
    tabs,
    ariaLabel,
  };
}

/**
 * Computes optimistic reactions when the current user selects an emoji:
 * removes if identical, replaces if different, or adds if none exists.
 */
export function applyLocalReactionToggle(
  reactions: MessageReaction[] | undefined,
  currentUser: PublicUser,
  emoji: string
): MessageReaction[] {
  const list = reactions ?? [];
  const existing = list.find((r) => {
    const { userId } = extractReactionUser(r.userId);
    return userId === currentUser._id;
  });

  const withoutCurrent = list.filter((r) => {
    const { userId } = extractReactionUser(r.userId);
    return userId !== currentUser._id;
  });

  if (existing?.emoji === emoji) {
    return withoutCurrent;
  }

  return [...withoutCurrent, { userId: currentUser, emoji }];
}

export function getTimestampMs(value?: Date | string | null): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function isStaleReactionUpdate(
  existingMessage: Pick<PopulatedMessage, "updatedAt">,
  incomingMessage: Pick<PopulatedMessage, "updatedAt">
): boolean {
  const existingMs = getTimestampMs(existingMessage.updatedAt);
  const incomingMs = getTimestampMs(incomingMessage.updatedAt);
  if (existingMs === null || incomingMs === null) return false;
  return incomingMs < existingMs;
}

export function areReactionsEqual(
  a?: MessageReaction[],
  b?: MessageReaction[]
): boolean {
  const listA = a ?? [];
  const listB = b ?? [];
  if (listA.length !== listB.length) return false;

  for (let i = 0; i < listA.length; i += 1) {
    if (listA[i].emoji !== listB[i].emoji) return false;
    const idA = extractReactionUser(listA[i].userId).userId;
    const idB = extractReactionUser(listB[i].userId).userId;
    if (idA !== idB) return false;
  }
  return true;
}

export function mergePendingReactionOverServer(
  serverReactions: MessageReaction[] | undefined,
  currentUser: PublicUser,
  pendingEmoji: string
): MessageReaction[] {
  const cleanServer = (serverReactions ?? []).filter((r) => {
    const { userId } = extractReactionUser(r.userId);
    return userId !== currentUser._id;
  });
  return pendingEmoji
    ? [...cleanServer, { userId: currentUser, emoji: pendingEmoji }]
    : cleanServer;
}

/**
 * Reconciles a server/socket reaction payload into a conversation message slice,
 * ignoring stale out-of-order updates and skipping identical-state copies so
 * sibling and unchanged messages preserve reference equality.
 */
export function applyIncomingReactionUpdate(
  slice: ConversationMessages | undefined,
  incoming: PopulatedMessage,
  registry: ReactionOpRegistry
): ConversationMessages | null {
  if (!slice) return null;

  const existing = slice.messages.find((m) => m._id === incoming._id);
  if (!existing) return null;

  if (isStaleReactionUpdate(existing, incoming)) {
    return null;
  }

  const activeOp = registry.pending.get(incoming._id);
  if (activeOp) {
    activeOp.baseReactions = incoming.reactions ?? [];
    activeOp.baseUpdatedAt = incoming.updatedAt;
    const merged = mergePendingReactionOverServer(
      incoming.reactions,
      activeOp.currentUser,
      activeOp.pendingEmoji
    );
    const sameTs =
      getTimestampMs(existing.updatedAt) === getTimestampMs(incoming.updatedAt);
    if (areReactionsEqual(existing.reactions, merged) && sameTs) {
      return null;
    }
    return {
      ...slice,
      messages: slice.messages.map((m) =>
        m._id === incoming._id
          ? {
              ...m,
              reactions: merged,
              updatedAt: incoming.updatedAt ?? m.updatedAt,
            }
          : m
      ),
    };
  }

  const nextReactions = incoming.reactions ?? [];
  const sameTs =
    getTimestampMs(existing.updatedAt) === getTimestampMs(incoming.updatedAt);
  if (areReactionsEqual(existing.reactions, nextReactions) && sameTs) {
    return null;
  }

  return {
    ...slice,
    messages: slice.messages.map((m) =>
      m._id === incoming._id
        ? {
            ...m,
            reactions: nextReactions,
            updatedAt: incoming.updatedAt ?? m.updatedAt,
          }
        : m
    ),
  };
}

/**
 * Executes an optimistic reaction mutation with sequence tracking, rapid-tap
 * coalescence, server reconciliation, and rollback + error reporting on failure.
 */
export async function runOptimisticReactionMutation(params: {
  registry: ReactionOpRegistry;
  getSlice: () => ConversationMessages | undefined;
  updateSlice: (
    updater: (slice: ConversationMessages) => ConversationMessages | null
  ) => void;
  messageId: string;
  emoji: string;
  currentUser: PublicUser;
  requestReact: (
    messageId: string,
    emoji: string
  ) => Promise<{ data?: { message?: PopulatedMessage } }>;
  onError: (err: unknown, fallback: string) => void;
}): Promise<void> {
  const {
    registry,
    getSlice,
    updateSlice,
    messageId,
    emoji,
    currentUser,
    requestReact,
    onError,
  } = params;

  const initialSlice = getSlice();
  const target = initialSlice?.messages.find((m) => m._id === messageId);
  if (!initialSlice || !target) return;

  const existingOp = registry.pending.get(messageId);
  const baseReactions = existingOp
    ? existingOp.baseReactions
    : (target.reactions ?? []);
  const baseUpdatedAt = existingOp ? existingOp.baseUpdatedAt : target.updatedAt;

  const nextReactions = applyLocalReactionToggle(
    target.reactions,
    currentUser,
    emoji
  );
  const pendingEmoji =
    nextReactions.find((r) => extractReactionUser(r.userId).userId === currentUser._id)
      ?.emoji ?? "";

  const opId = ++registry.nextOpId;
  registry.pending.set(messageId, {
    opId,
    baseReactions,
    baseUpdatedAt,
    pendingEmoji,
    currentUser,
  });

  updateSlice((slice) => ({
    ...slice,
    messages: slice.messages.map((m) =>
      m._id === messageId ? { ...m, reactions: nextReactions } : m
    ),
  }));

  try {
    const response = await requestReact(messageId, emoji);
    const active = registry.pending.get(messageId);
    if (active?.opId !== opId) {
      return;
    }
    registry.pending.delete(messageId);

    const serverMessage = response?.data?.message;
    if (serverMessage) {
      const normalized = normalizeSocketMessage(serverMessage);
      updateSlice((slice) =>
        applyIncomingReactionUpdate(slice, normalized, registry)
      );
    }
  } catch (err) {
    onError(err, "Failed to update reaction");

    const active = registry.pending.get(messageId);
    if (active?.opId !== opId) {
      return;
    }
    registry.pending.delete(messageId);

    updateSlice((slice) => ({
      ...slice,
      messages: slice.messages.map((m) =>
        m._id === messageId
          ? ({
              ...m,
              reactions: active.baseReactions,
              updatedAt: active.baseUpdatedAt,
            } as typeof m)
          : m
      ),
    }));
  }
}
