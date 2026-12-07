import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

type DetailPanelHeaderProps = {
  isGroup: boolean;
  onClose: () => void;
  headingId?: string;
};

export function DetailPanelHeader({
  isGroup,
  onClose,
  headingId,
}: DetailPanelHeaderProps) {
  return (
    <div className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-sidebar px-4">
      <h2
        id={headingId}
        className="font-heading text-sm font-bold text-foreground"
      >
        {isGroup ? "Group Info" : "Contact Info"}
      </h2>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onClose}
        aria-label="Close details panel"
        className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-row-hover hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default DetailPanelHeader;
