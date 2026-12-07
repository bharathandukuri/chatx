import { useUpdateProfile } from "@/api/hooks/user";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Globe, Eye, MessageSquare, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import type { User } from "@/types/user";
import { showApiError } from "@/lib/api-error";

interface PrivacySectionProps {
  currentUser?: User;
}

export function PrivacySection({ currentUser }: PrivacySectionProps) {
  const updateProfileMutation = useUpdateProfile();

  const onlineStatus = currentUser?.privacyOnlineStatus ?? "everyone";
  const lastSeen = currentUser?.privacyLastSeen ?? "everyone";
  const readReceipts = currentUser?.privacyReadReceipts ?? true;
  const allowUnknown = currentUser?.privacyAllowUnknown ?? true;

  const handleUpdatePrivacySetting = async (
    key: string,
    value: string | boolean
  ) => {
    const formData = new FormData();
    formData.append(key, String(value));
    try {
      await updateProfileMutation.mutateAsync(formData);
      toast.success("Privacy preference updated");
    } catch (err) {
      showApiError(err, "Failed to update privacy preference");
      console.error(err);
    }
  };

  const visibilityOptions = [
    { value: "everyone", label: "Everyone" },
    { value: "conversations", label: "My Conversations Only" },
    { value: "nobody", label: "Nobody" },
  ];

  return (
    <div>
      <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Privacy
      </h2>
      <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card shadow-xs">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Globe className="h-4.5 w-4.5 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <Label
                htmlFor="privacy-online-status"
                className="text-sm font-medium"
              >
                Online Status
              </Label>
              <p className="text-xs text-muted-foreground">
                Who can see when you&apos;re active
              </p>
            </div>
          </div>
          <select
            id="privacy-online-status"
            value={onlineStatus}
            onChange={(e) =>
              handleUpdatePrivacySetting("privacyOnlineStatus", e.target.value)
            }
            disabled={updateProfileMutation.isPending}
            className="h-8 w-full shrink-0 rounded-md border border-input-border bg-card px-2.5 text-xs font-medium focus:border-ring focus:ring-2 focus:ring-ring/30 focus:outline-none disabled:opacity-50 sm:w-auto"
          >
            {visibilityOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Eye className="h-4.5 w-4.5 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <Label htmlFor="privacy-last-seen" className="text-sm font-medium">
                Last Seen
              </Label>
              <p className="text-xs text-muted-foreground">
                Who can see your last active time
              </p>
            </div>
          </div>
          <select
            id="privacy-last-seen"
            value={lastSeen}
            onChange={(e) =>
              handleUpdatePrivacySetting("privacyLastSeen", e.target.value)
            }
            disabled={updateProfileMutation.isPending}
            className="h-8 w-full shrink-0 rounded-md border border-input-border bg-card px-2.5 text-xs font-medium focus:border-ring focus:ring-2 focus:ring-ring/30 focus:outline-none disabled:opacity-50 sm:w-auto"
          >
            {visibilityOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <MessageSquare className="h-4.5 w-4.5 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <Label
                htmlFor="privacy-read-receipts"
                className="text-sm font-medium"
              >
                Read Receipts
              </Label>
              <p className="text-xs text-muted-foreground">
                Show double-tick when messages are read
              </p>
            </div>
          </div>
          <Switch
            id="privacy-read-receipts"
            checked={readReceipts}
            disabled={updateProfileMutation.isPending}
            onCheckedChange={(checked) =>
              handleUpdatePrivacySetting("privacyReadReceipts", checked)
            }
            aria-label="Toggle read receipts"
          />
        </div>

        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <ShieldAlert className="h-4.5 w-4.5 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <Label
                htmlFor="privacy-restrict-unknown"
                className="text-sm font-medium"
              >
                Restrict Unknown Contacts
              </Label>
              <p className="text-xs text-muted-foreground">
                Hide from search and block new chats from users you don&apos;t
                share conversations with
              </p>
            </div>
          </div>
          <Switch
            id="privacy-restrict-unknown"
            checked={!allowUnknown}
            disabled={updateProfileMutation.isPending}
            onCheckedChange={(restrict) =>
              handleUpdatePrivacySetting("privacyAllowUnknown", !restrict)
            }
            aria-label="Toggle restrict unknown contacts"
          />
        </div>
      </div>
    </div>
  );
}
export default PrivacySection;
