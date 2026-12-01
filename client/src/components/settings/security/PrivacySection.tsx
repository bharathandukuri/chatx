import { useUpdateProfile } from "@/api/hooks/user";
import { Globe, Eye, MessageSquare, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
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
      <div className="divide-y divide-border/50 rounded-xl border border-border/50 bg-card shadow-xs">
        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
              <Globe className="h-4.5 w-4.5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium">Online Status</p>
              <p className="text-xs text-muted-foreground">
                Who can see when you're active
              </p>
            </div>
          </div>
          <select
            value={onlineStatus}
            onChange={(e) =>
              handleUpdatePrivacySetting("privacyOnlineStatus", e.target.value)
            }
            disabled={updateProfileMutation.isPending}
            className="h-8 rounded-md border border-input-border bg-card px-2 text-xs font-medium focus:border-ring focus:ring-2 focus:ring-ring/30 focus:outline-none disabled:opacity-50"
          >
            {visibilityOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
              <Eye className="h-4.5 w-4.5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium">Last Seen</p>
              <p className="text-xs text-muted-foreground">
                Who can see your last active time
              </p>
            </div>
          </div>
          <select
            value={lastSeen}
            onChange={(e) =>
              handleUpdatePrivacySetting("privacyLastSeen", e.target.value)
            }
            disabled={updateProfileMutation.isPending}
            className="h-8 rounded-md border border-input-border bg-card px-2 text-xs font-medium focus:border-ring focus:ring-2 focus:ring-ring/30 focus:outline-none disabled:opacity-50"
          >
            {visibilityOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        {/* Read Receipts */}
        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
              <MessageSquare className="h-4.5 w-4.5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium">Read Receipts</p>
              <p className="text-xs text-muted-foreground">
                Show double-tick when messages are read
              </p>
            </div>
          </div>
          <button
            onClick={() =>
              handleUpdatePrivacySetting("privacyReadReceipts", !readReceipts)
            }
            disabled={updateProfileMutation.isPending}
            className={cn(
              "relative h-6 w-11 rounded-full border transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 focus:outline-none disabled:opacity-50",
              readReceipts ? "border-primary bg-primary" : "border-input-border bg-muted"
            )}
            aria-label="Toggle read receipts"
          >
            <span
              className={cn(
                "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                readReceipts ? "translate-x-5" : "translate-x-0"
              )}
            />
          </button>
        </div>

        {/* Restrict Unknown Contacts */}
        <div className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
              <ShieldAlert className="h-4.5 w-4.5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium">Restrict Unknown Contacts</p>
              <p className="text-xs text-muted-foreground">
                Hide from search and block new chats from users you don't share
                conversations with
              </p>
            </div>
          </div>
          <button
            onClick={() =>
              handleUpdatePrivacySetting("privacyAllowUnknown", !allowUnknown)
            }
            disabled={updateProfileMutation.isPending}
            className={cn(
              "relative h-6 w-11 rounded-full border transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 focus:outline-none disabled:opacity-50",
              !allowUnknown ? "border-primary bg-primary" : "border-input-border bg-muted"
            )}
            aria-label="Toggle restrict unknown contacts"
          >
            <span
              className={cn(
                "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                !allowUnknown ? "translate-x-5" : "translate-x-0"
              )}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
export default PrivacySection;
