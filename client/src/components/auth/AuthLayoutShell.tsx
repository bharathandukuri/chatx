import type { ReactNode } from "react";
import { Lock, MessageSquare, Moon, ShieldCheck, Sun } from "lucide-react";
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
  tagline,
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
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4 py-10 text-foreground sm:px-6">
      {/* Live region for screen-reader error and status updates */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement ?? ""}
      </div>

      {/* Subtle ambient background canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl dark:bg-primary/14" />
        <div className="absolute -right-28 -bottom-36 h-80 w-80 rounded-full bg-primary/8 blur-3xl dark:bg-primary/10" />
        <div className="absolute inset-0 bg-[radial-gradient(oklch(0.5_0_0/0.07)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_40%,#000_35%,transparent_100%)] dark:bg-[radial-gradient(oklch(1_0_0/0.055)_1px,transparent_1px)]" />
      </div>

      {/* Color theme switcher */}
      <div className="fixed top-4 right-4 z-20 sm:top-6 sm:right-6">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="h-9 w-9 rounded-full border border-border/70 bg-card/80 text-muted-foreground shadow-xs backdrop-blur-md hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <Sun className="h-4 w-4 scale-100 rotate-0 transition-transform dark:scale-0 dark:-rotate-90 motion-reduce:transition-none" />
          <Moon className="absolute h-4 w-4 scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0 motion-reduce:transition-none" />
        </Button>
      </div>

      {/* Centered single-column container */}
      <main className="relative z-10 w-full max-w-[436px] space-y-5">
        <header className="flex flex-col items-center gap-2 text-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25 ring-1 ring-primary/20">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="text-left">
              <span className="font-heading block text-xl leading-none font-bold tracking-tight">
                ChatX
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                Real-time messaging
              </span>
            </div>
          </div>

          {tagline && (
            <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
              {tagline}
            </p>
          )}
        </header>

        <Card
          className={cn(
            "w-full gap-5 rounded-3xl border border-border/75 bg-card/95 py-6 shadow-[0_18px_48px_-16px_rgba(0,0,0,0.12)] backdrop-blur-xl dark:border-border/80 dark:shadow-[0_24px_60px_-18px_rgba(0,0,0,0.65)] [&_[data-slot=card-footer].border-t]:pt-4! [&_[data-slot=card-header]]:pb-1",
            cardClassName
          )}
        >
          {children}
        </Card>

        <footer className="flex items-center justify-center gap-3 text-xs text-muted-foreground/80">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-primary/80" />
            2FA &amp; session control
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-primary/80" />
            Private DMs &amp; groups
          </span>
        </footer>
      </main>
    </div>
  );
}

export default AuthLayoutShell;
