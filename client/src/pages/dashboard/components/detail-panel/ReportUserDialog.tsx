import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { useReportUser } from "@/api/hooks/user";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { showApiError } from "@/lib/api-error";
import {
  REPORT_REASON_MAX_LENGTH,
  REPORT_REASON_PRESETS,
  buildReportReason,
} from "@/lib/detail-panel-utils";

type ReportUserDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  displayName: string;
};

export function ReportUserDialog({
  open,
  onOpenChange,
  userId,
  displayName,
}: ReportUserDialogProps) {
  const [preset, setPreset] = useState<string>(REPORT_REASON_PRESETS[0]);
  const [details, setDetails] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const reportMutation = useReportUser();

  const resetForm = () => {
    setPreset(REPORT_REASON_PRESETS[0]);
    setDetails("");
    setValidationError(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (reportMutation.isPending) return;
      resetForm();
      onOpenChange(false);
      return;
    }
    onOpenChange(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const check = buildReportReason(preset, details);
    if (!check.valid) {
      setValidationError(check.error);
      return;
    }

    setValidationError(null);
    try {
      await reportMutation.mutateAsync({ userId, reason: check.reason });
      toast.success("Report submitted. Thank you for helping keep ChatX safe.");
      resetForm();
      onOpenChange(false);
    } catch (error) {
      showApiError(error, "Failed to submit report");
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[90dvh] max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border/80 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Flag className="size-4 text-destructive" />
            <DialogTitle>Report {displayName}</DialogTitle>
          </div>
          <DialogDescription>
            Tell us why you are reporting this account. Recent context may be
            reviewed by moderation.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
            <div className="space-y-2.5">
              <Label>Reason</Label>
              <RadioGroup
                value={preset}
                onValueChange={(value) => {
                  setPreset(value);
                  setValidationError(null);
                }}
                className="gap-2"
              >
                {REPORT_REASON_PRESETS.map((option) => {
                  const id = `report-reason-${option.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
                  return (
                    <label
                      key={option}
                      htmlFor={id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border/80 bg-card px-3 py-2.5 text-sm transition-colors hover:bg-row-hover has-data-[state=checked]:border-row-selected-border/50 has-data-[state=checked]:bg-row-selected"
                    >
                      <RadioGroupItem value={option} id={id} />
                      <span className="font-medium text-foreground">
                        {option}
                      </span>
                    </label>
                  );
                })}
              </RadioGroup>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="report-details">
                  {preset === "Other"
                    ? "Details (required)"
                    : "Additional details (optional)"}
                </Label>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {details.trim().length} / {REPORT_REASON_MAX_LENGTH}
                </span>
              </div>
              <Textarea
                id="report-details"
                value={details}
                onChange={(event) => {
                  setDetails(event.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Describe what happened..."
                rows={3}
                disabled={reportMutation.isPending}
                aria-invalid={Boolean(validationError)}
              />
              {validationError && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {validationError}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="border-t border-border/80 bg-muted/20 px-5 py-3.5 sm:px-6">
            <Button
              type="button"
              variant="outline"
              disabled={reportMutation.isPending}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive-solid"
              disabled={reportMutation.isPending}
            >
              {reportMutation.isPending && <Spinner className="mr-2 size-4" />}
              Submit report
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
