import type { ReactNode } from "react";
import { CheckCheck, Lock, MessageSquare, Moon, ShieldCheck, Sun, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

interface AuthLayoutShellProps {
  children: ReactNode;
  announcement?: string | null;
  tagline?: string;
  cardClassName?: string;
}

export function AuthLayoutShell({
  children,
  announcement,
  tagline = "Fast, reliable conversations for direct messages and private groups.",
  cardClassName,
}: AuthLayoutShellProps) {
  const { theme, setTheme } = useTheme();

  const toggleTheme = () => {
    const isCurrentlyDark =
      theme === "dark" ||
      (theme === "system" &&
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    setTheme(isCurrentlyDark ? "light" : "dark");
  };

  return (
    <div className="relative min-h-screen bg-background text-foreground lg:grid lg:grid-cols-12">
      {/* Live region for screen-reader error and status updates */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement ?? ""}
      </div>

      {/* Desktop branded split panel */}
      <aside className="relative hidden overflow-hidden border-r border-border/60 bg-gradient-to-br from-primary/10 via-background to-secondary/60 p-10 lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:col-span-6 xl:p-14 dark:from-primary/15 dark:via-card/50 dark:to-background">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -left-24 h-80 w-80 rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -bottom-24 h-80 w-80 rounded-full bg-primary/10 blur-3xl"
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <span className="font-heading text-xl font-bold tracking-tight">
                ChatX
              </span>
              <p className="text-xs text-muted-foreground">Real-time messaging</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/80 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Live Sync
          </span>
        </div>

        {/* Pure SVG / CSS chat preview illustration */}
        <div
          aria-hidden="true"
          className="relative z-10 mx-auto my-8 w-full max-w-md space-y-4"
        >
          <div className="rounded-3xl border border-border/70 bg-card/85 p-5 shadow-2xl shadow-black/5 backdrop-blur-md dark:bg-card/70 dark:shadow-black/40">
            <div className="mb-4 flex items-center justify-between border-b border-border/50 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                  CX
                </div>
                <div>
                  <div className="text-xs font-semibold">Design Sync</div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                    3 members online
                  </div>
                </div>
              </div>
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 text-muted-foreground/70"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>

            <div className="space-y-3 text-xs">
              <div className="max-w-[82%] rounded-2xl rounded-tl-sm bg-muted px-3.5 py-2.5 text-foreground shadow-xs">
                <p>Pushed the new release notes and shared the mockup files.</p>
                <span className="mt-1 block text-[10px] text-muted-foreground">
                  10:42 AM
                </span>
              </div>

              <div className="ml-auto max-w-[82%] rounded-2xl rounded-tr-sm bg-primary px-3.5 py-2.5 text-primary-foreground shadow-sm">
                <p>Looks super crisp — let&apos;s ship this afternoon!</p>
                <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-primary-foreground/80">
                  <span>10:43 AM</span>
                  <CheckCheck className="h-3.5 w-3.5" />
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-border/60 bg-background/70 px-3 py-2 text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70 motion-safe:animate-pulse" />
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70 motion-safe:animate-pulse [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70 motion-safe:animate-pulse [animation-delay:300ms]" />
                <span className="ml-1 text-[11px]">Maya is typing…</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom value props */}
        <div className="relative z-10 space-y-4">
          <p className="max-w-md font-heading text-lg font-medium leading-relaxed text-foreground">
            {tagline}
          </p>
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1">
              <Users className="h-3.5 w-3.5 text-primary" />
              DMs &amp; Group Threads
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              2FA &amp; Active Sessions
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1">
              <Lock className="h-3.5 w-3.5 text-primary" />
              Private Media Sharing
            </span>
          </div>
        </div>
      </aside>

      {/* Main form side */}
      <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6 lg:col-span-7 lg:px-10 xl:col-span-6">
        <div className="absolute top-4 right-4 z-10 sm:top-6 sm:right-6">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="rounded-full border border-border/60 bg-card/70 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            <Sun className="h-4 w-4 scale-100 rotate-0 transition-transform dark:scale-0 dark:-rotate-90 motion-reduce:transition-none" />
            <Moon className="absolute h-4 w-4 scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0 motion-reduce:transition-none" />
          </Button>
        </div>

        <main className="w-full max-w-md">
          {/* Compact mobile brand header */}
          <div className="mb-6 flex flex-col items-center gap-2 text-center lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
              <MessageSquare className="h-5 w-5" />
            </div>
            <span className="font-heading text-xl font-bold tracking-tight">
              ChatX
            </span>
          </div>

          <Card
            className={cn(
              "w-full border-border/70 bg-card/95 shadow-xl shadow-black/5 backdrop-blur-sm dark:shadow-black/35",
              cardClassName
            )}
          >
            {children}
          </Card>
        </main>
      </div>
    </div>
  );
}

export default AuthLayoutShell;
