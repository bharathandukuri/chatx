import type { MessageWithStatus, PopulatedMessage } from "@/types/chat";

export type ChatMessage = PopulatedMessage | MessageWithStatus;

export function dedupeMessages(messages: ChatMessage[]): ChatMessage[] {
  const seenId = new Set<string>();
  const seenLocalId = new Set<string>();
  const result: ChatMessage[] = [];

  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    const id = message._id;
    const localId = "localId" in message ? message.localId : undefined;

    if (id && seenId.has(id)) continue;
    if (localId && seenLocalId.has(localId)) continue;
    if (id && seenLocalId.has(id)) continue;
    if (localId && seenId.has(localId)) continue;

    if (id) seenId.add(id);
    if (localId) seenLocalId.add(localId);

    result.unshift(message);
  }

  return result;
}

export function mergeOlderMessages(
  older: PopulatedMessage[],
  current: ChatMessage[]
): ChatMessage[] {
  return dedupeMessages([...older, ...current]);
}

export function isMessageReadBy(
  message: PopulatedMessage,
  userId: string
): boolean {
  if (!userId) return false;
  return (
    message.readBy?.some((id) => {
      if (id == null) return false;
      const idStr =
        typeof id === "object" && "_id" in id
          ? String((id as { _id: unknown })._id)
          : String(id);
      return idStr === userId;
    }) ?? false
  );
}
