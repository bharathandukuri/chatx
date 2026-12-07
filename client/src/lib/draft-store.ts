/**
 * Strictly in-memory per-conversation message draft store.
 * Drafts intentionally never touch localStorage/sessionStorage and are
 * cleared in full on logout via `useChatStore.getState().reset()`.
 */

const draftsByConversation = new Map<string, string>();

export function getConversationDraft(conversationId: string): string {
  if (!conversationId) return "";
  return draftsByConversation.get(conversationId) ?? "";
}

export function setConversationDraft(
  conversationId: string,
  text: string
): void {
  if (!conversationId) return;
  if (!text) {
    draftsByConversation.delete(conversationId);
    return;
  }
  draftsByConversation.set(conversationId, text);
}

export function clearConversationDraft(conversationId: string): void {
  if (!conversationId) return;
  draftsByConversation.delete(conversationId);
}

export function clearAllDrafts(): void {
  draftsByConversation.clear();
}

export function getDraftCountForTests(): number {
  return draftsByConversation.size;
}
