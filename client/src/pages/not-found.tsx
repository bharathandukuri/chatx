import { ArrowLeft, Compass, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import useAuth from "@/context/auth.context";

export default function NotFoundPage() {
  const { isAuthenticated } = useAuth();
  const target = isAuthenticated ? "/chat" : "/auth/login";
  const label = isAuthenticated ? "Back to chats" : "Go to sign in";

  return (
    <main
      id="main-content"
      tabIndex={-1}
      data-slot="not-found-page"
      className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-12 text-center text-foreground outline-none"
    >
      <div className="w-full max-w-md space-y-5 rounded-3xl border border-border bg-card p-6 shadow-card-elevated sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-row-selected-border bg-row-selected text-primary-text">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wider text-primary-text uppercase">
            Error 404
          </p>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Page not found
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The page you&apos;re looking for doesn&apos;t exist or may have been moved.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button asChild size="lg" className="gap-2 rounded-xl">
            <Link to={target}>
              {isAuthenticated ? (
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              )}
              {label}
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
