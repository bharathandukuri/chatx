import { useRef } from "react";
import { Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  getConversationConfirmCopy,
  type ConversationConfirmKind,
} from "@/lib/conversation-confirm";

type ConversationConfirmDialogProps = {
  action: ConversationConfirmKind | null;
  conversationTitle: string;
  isOnlyParticipant?: boolean;
  isPending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void> | void;
};

/**
 * Confirmation dialog for irreversible conversation actions (delete DM,
 * delete group, leave group), keeping Cancel focused by default.
 */
export function ConversationConfirmDialog({
  action,
  conversationTitle,
  isOnlyParticipant = false,
  isPending,
  onOpenChange,
  onConfirm,
}: ConversationConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const copy = action
    ? getConversationConfirmCopy({
        kind: action,
        conversationTitle,
        isOnlyParticipant,
      })
    : null;

  return (
    <AlertDialog
      open={Boolean(action)}
      onOpenChange={(open) => {
        if (!open && isPending) return;
        onOpenChange(open);
      }}
    >
      <AlertDialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancelRef.current?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{copy?.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy?.description}</AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} disabled={isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isPending}
            onClick={(event) => {
              event.preventDefault();
              void onConfirm();
            }}
          >
            {isPending && (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin motion-reduce:animate-none" />
            )}
            {copy?.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
