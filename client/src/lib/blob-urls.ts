import type { ChatMessage } from "./message-utils";

export function isBlobUrl(url?: string | null): url is string {
  return typeof url === "string" && url.startsWith("blob:");
}

export function revokeBlobUrl(
  url?: string | null,
  revokeFn: (url: string) => void = (target) => URL.revokeObjectURL(target)
): void {
  if (isBlobUrl(url)) {
    revokeFn(url);
  }
}

export function revokeMessageBlobUrls(
  message?: Pick<ChatMessage, "attachments"> | null,
  revokeFn?: (url: string) => void
): void {
  if (!message?.attachments?.length) return;
  for (const attachment of message.attachments) {
    revokeBlobUrl(attachment?.url, revokeFn);
  }
}

export function stripMessageBlobUrls<T extends ChatMessage>(
  message: T,
  revokeFn?: (url: string) => void
): T {
  revokeMessageBlobUrls(message, revokeFn);
  if (!message.attachments?.some((att) => isBlobUrl(att?.url))) {
    return message;
  }
  return {
    ...message,
    attachments: message.attachments.map((att) =>
      isBlobUrl(att?.url) ? { ...att, url: "" } : att
    ),
  };
}

export function revokeSliceBlobUrls(
  messagesByConversation: Record<string, { messages: ChatMessage[] }>,
  revokeFn?: (url: string) => void
): void {
  for (const slice of Object.values(messagesByConversation)) {
    for (const message of slice.messages) {
      revokeMessageBlobUrls(message, revokeFn);
    }
  }
}
