import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

type DetailPanelHeaderProps = {
  isGroup: boolean;
  onClose: () => void;
};

export function DetailPanelHeader({ isGroup, onClose }: DetailPanelHeaderProps) {
  return (
    <div className="flex h-14 items-center justify-between border-b border-border/40 px-4 shrink-0 bg-card/50">
      <h2 className="text-sm font-semibold text-foreground">
        {isGroup ? "Group Info" : "Contact Info"}
      </h2>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onClose}
        className="h-8 w-8 text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default DetailPanelHeader;
