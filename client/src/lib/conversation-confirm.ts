export type ConversationConfirmKind = "delete-dm" | "delete-group" | "leave-group";

export interface ConversationConfirmCopy {
  title: string;
  description: string;
  confirmLabel: string;
}

/**
 * Produces explicit title, impact sentence, and CTA label for destructive
 * conversation actions so users see when messages/files are deleted for all.
 */
export function getConversationConfirmCopy(options: {
  kind: ConversationConfirmKind;
  conversationTitle: string;
  isOnlyParticipant?: boolean;
}): ConversationConfirmCopy {
  const { kind, conversationTitle, isOnlyParticipant = false } = options;
  const label = conversationTitle.trim() || "this conversation";

  switch (kind) {
    case "delete-dm":
      return {
        title: `Delete chat with ${label}?`,
        description: `This permanently deletes all messages and shared files for both you and ${label}, and cannot be undone.`,
        confirmLabel: "Delete chat",
      };
    case "delete-group":
      return {
        title: `Delete "${label}"?`,
        description:
          "This permanently deletes the group, all messages, and shared files for every participant, and cannot be undone.",
        confirmLabel: "Delete group",
      };
    case "leave-group":
      return {
        title: `Leave "${label}"?`,
        description: isOnlyParticipant
          ? "You are the last member left, so leaving permanently deletes the group, all messages, and all shared files."
          : "You will be removed from this group and stop receiving messages unless an admin adds you back.",
        confirmLabel: "Leave group",
      };
  }
}
