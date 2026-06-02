import { useState } from "react";
import { ChevronLeft, User, Mail, Palette, Lock, Monitor } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import ProfileTab from "@/components/settings/profile";
import SessionsTab from "@/components/settings/session";
import type { LucideIcon } from "lucide-react";

type SettingsTab = {
  id: string;
  label: string;
  icon: LucideIcon;
};

const settingsTabs: SettingsTab[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "account", label: "Account", icon: Mail },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "security", label: "Security", icon: Lock },
  { id: "sessions", label: "Sessions", icon: Monitor },
];

type SettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const [activeTab, setActiveTab] = useState<string | null>(null);

  const showSidebar = !activeTab;
  const showContent = !!activeTab;

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        onOpenChange(val);
        if (!val) setActiveTab(null);
      }}
    >
      <DialogContent className="h-dvh max-w-full overflow-hidden p-0 md:h-150 md:max-w-4xl">
        <div className="flex h-full flex-col md:flex-row">
          <div
            className={cn(
              "w-full shrink-0 bg-muted/40 p-4 md:block md:w-64 md:border-r",
              !showSidebar && "hidden"
            )}
          >
            <h2 className="mb-4 text-xl font-bold md:text-sm md:font-semibold md:text-muted-foreground">
              Settings
            </h2>

            <div className="space-y-1">
              {settingsTabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-base font-medium transition-colors md:py-2 md:text-sm",
                      activeTab === tab.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col md:flex",
              !showContent && "hidden"
            )}
          >
            <DialogHeader className="shrink-0 border-b p-4 md:border-none md:p-6 md:pb-0">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  onClick={() => setActiveTab(null)}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>

                <DialogTitle className="text-xl capitalize">
                  {activeTab || "Select Setting"}
                </DialogTitle>
              </div>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto p-6">
              <div className="space-y-6">
                {activeTab === "profile" && (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Manage your public profile information.
                    </p>
                    <div className="rounded-lg border bg-card p-6">
                      <ProfileTab />
                    </div>
                  </div>
                )}

                {activeTab === "account" && (
                  <div className="rounded-lg border border-dashed p-12 text-center text-muted-foreground">
                    📧 Account settings coming soon
                  </div>
                )}

                {activeTab === "appearance" && (
                  <div className="rounded-lg border border-dashed p-12 text-center text-muted-foreground">
                    🎨 Theme / UI settings coming soon
                  </div>
                )}

                {activeTab === "security" && (
                  <div className="rounded-lg border border-dashed p-12 text-center text-muted-foreground">
                    🔒 Security settings coming soon
                  </div>
                )}

                {activeTab === "sessions" && (
                  <div className="space-y-4">
                    <div className="rounded-lg border bg-card p-4">
                      <SessionsTab />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
