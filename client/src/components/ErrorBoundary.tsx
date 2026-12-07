import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type ErrorBoundaryProps = {
  children: ReactNode;
  level?: "app" | "route";
  resetKey?: string;
  onReset?: () => void;
};

type ErrorBoundaryState = {
  hasError: boolean;
  errorMessage: string;
};

/**
 * Catches unexpected rendering errors at app or route scope without crashing
 * the entire UI shell and offers a clear recovery path.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error && error.message.trim()
        ? error.message
        : "An unexpected error occurred while rendering this view.";
    return {
      hasError: true,
      errorMessage: message,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.level ?? "route"}]`, error, info);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && this.props.resetKey !== prevProps.resetKey) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: "" });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isAppLevel = this.props.level === "app";

    return (
      <main
        role="alert"
        data-slot={isAppLevel ? "app-error-boundary" : "route-error-boundary"}
        className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-6 py-12 text-center text-foreground"
      >
        <div className="w-full max-w-md space-y-5 rounded-3xl border border-border bg-card p-6 shadow-card-elevated sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive-soft text-destructive">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-heading text-xl font-bold tracking-tight">
              {isAppLevel ? "Something went wrong" : "Unable to display this page"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isAppLevel
                ? "ChatX encountered an unexpected problem. Reload the page to continue."
                : "Something went wrong loading this section. You can retry or reload."}
            </p>
            {this.state.errorMessage && (
              <p className="rounded-lg border border-border bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
                {this.state.errorMessage}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {!isAppLevel && (
              <Button type="button" variant="outline" onClick={this.handleReset}>
                Try again
              </Button>
            )}
            <Button type="button" onClick={this.handleReload} className="gap-2">
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Reload page
            </Button>
          </div>
        </div>
      </main>
    );
  }
}
