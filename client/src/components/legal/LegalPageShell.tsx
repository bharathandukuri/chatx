import type { ReactNode } from "react";
import { ArrowLeft, MessageSquare, Moon, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import useAuth from "@/context/auth.context";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface LegalSectionItem {
  id: string;
  title: string;
  content: ReactNode;
}

interface LegalPageShellProps {
  activePage: "terms" | "privacy";
  title: string;
  subtitle: string;
  lastUpdated: string;
  sections: LegalSectionItem[];
}

export function LegalPageShell({
  activePage,
  title,
  subtitle,
  lastUpdated,
  sections,
}: LegalPageShellProps) {
  const { isAuthenticated } = useAuth();
  const { theme, setTheme } = useTheme();

  const toggleTheme = () => {
    const isCurrentlyDark =
      theme === "dark" ||
      (theme === "system" &&
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    setTheme(isCurrentlyDark ? "light" : "dark");
  };

  const backTarget = isAuthenticated ? "/chat" : "/auth/login";
  const backLabel = isAuthenticated ? "Back to ChatX" : "Back to Sign in";

  return (
    <div className="relative min-h-dvh bg-background text-foreground">
      {/* Ambient top glow matching auth pages */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-80 overflow-hidden"
      >
        <div className="mx-auto h-72 max-w-3xl rounded-full bg-primary/8 blur-3xl dark:bg-primary/12" />
      </div>

      {/* Top navigation bar */}
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to={backTarget}
              className="flex items-center gap-2.5 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/20">
                <MessageSquare className="h-4 w-4" />
              </div>
              <span className="font-heading text-base font-bold tracking-tight">
                ChatX
              </span>
            </Link>

            <span aria-hidden="true" className="text-border">
              /
            </span>

            <nav aria-label="Legal documents" className="flex items-center gap-1">
              <Link
                to="/terms"
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  activePage === "terms"
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                Terms
              </Link>
              <Link
                to="/privacy"
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  activePage === "privacy"
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                Privacy
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground"
            >
              <Link to={backTarget}>
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{backLabel}</span>
              </Link>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="h-8 w-8 rounded-full border border-border/70 bg-card/70 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Sun className="h-4 w-4 scale-100 rotate-0 transition-transform dark:scale-0 dark:-rotate-90" />
              <Moon className="absolute h-4 w-4 scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0" />
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="space-y-8">
          {/* Document Hero */}
          <div className="space-y-3 border-b border-border/60 pb-6">
            <div className="inline-flex items-center rounded-full border border-border/70 bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
              Last updated: {lastUpdated}
            </div>
            <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              {title}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {subtitle}
            </p>
          </div>

          {/* Quick section navigation */}
          <nav
            aria-label="Table of contents"
            className="rounded-2xl border border-border/60 bg-card/70 p-4 sm:p-5"
          >
            <p className="mb-2.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              On this page
            </p>
            <ol className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="inline-flex items-baseline gap-2 rounded-sm text-muted-foreground transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="text-xs font-medium text-primary/80">
                      {index + 1}.
                    </span>
                    <span>{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {/* Sections */}
          <div className="space-y-6">
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-20 rounded-2xl border border-border/60 bg-card/85 p-5 shadow-xs sm:p-6"
              >
                <h2 className="font-heading mb-3 flex items-baseline gap-2.5 text-lg font-semibold tracking-tight sm:text-xl">
                  <span className="text-sm font-bold text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{section.title}</span>
                </h2>
                <div className="space-y-3 text-sm leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                  {section.content}
                </div>
              </section>
            ))}
          </div>

          {/* Bottom cross-links */}
          <footer className="flex flex-col items-start justify-between gap-4 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <p>
              Questions about these terms or your data? Manage privacy controls
              in Settings or delete your account anytime.
            </p>
            <div className="flex items-center gap-4 font-medium">
              {activePage === "terms" ? (
                <Link
                  to="/privacy"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  Read Privacy Policy →
                </Link>
              ) : (
                <Link
                  to="/terms"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  Read Terms of Service →
                </Link>
              )}
              {!isAuthenticated && (
                <Link
                  to="/auth/register"
                  className="text-foreground underline-offset-4 hover:underline"
                >
                  Create account
                </Link>
              )}
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default LegalPageShell;
