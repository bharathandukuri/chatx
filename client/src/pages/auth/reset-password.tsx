import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import useAuth from "@/context/auth.context";
import { decodeJWT } from "@/utils/jwt";
import { ArrowLeft, Clock, XCircle } from "lucide-react";

type InitialTokenState = "valid" | "missing" | "invalid" | "expired";

function inspectResetToken(token: string): InitialTokenState {
  if (!token) return "missing";
  try {
    const decoded = decodeJWT(token) as { exp?: number; sub?: string; type?: string };
    if (!decoded?.sub || (decoded.type && decoded.type !== "PASSWORD_RESET")) {
      return "invalid";
    }
    if (decoded.exp && decoded.exp * 1000 <= Date.now()) {
      return "expired";
    }
    return "valid";
  } catch {
    return "invalid";
  }
}

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { isAuthenticated, clearAuth } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const initialTokenState = useMemo(() => inspectResetToken(token), [token]);
  const [rejectedState, setRejectedState] = useState<{
    status: "invalid" | "expired";
    message?: string;
  } | null>(null);
  const [announcement, setAnnouncement] = useState<string | null>(null);

  const effectiveState: InitialTokenState =
    rejectedState?.status ?? initialTokenState;

  const handleSuccess = () => {
    if (isAuthenticated) {
      clearAuth();
    }
    navigate("/auth/login", { replace: true });
  };

  if (effectiveState !== "valid") {
    const isExpired = effectiveState === "expired";
    return (
      <AuthLayoutShell
        announcement={
          announcement ??
          (isExpired
            ? "This password reset link has expired."
            : "This password reset link is invalid.")
        }
      >
        <CardHeader className="space-y-2 pb-4 text-left">
          <div
            className={
              isExpired
                ? "inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400"
                : "inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-destructive/15 text-destructive"
            }
          >
            {isExpired ? (
              <Clock className="h-6 w-6" />
            ) : (
              <XCircle className="h-6 w-6" />
            )}
          </div>
          <CardTitle className="font-heading text-2xl font-bold tracking-tight">
            {isExpired ? "Reset link expired" : "Invalid reset link"}
          </CardTitle>
          <CardDescription>
            {rejectedState?.message ??
              (effectiveState === "missing"
                ? "This password reset link is missing a token."
                : isExpired
                  ? "This password reset link has expired. Request a fresh one to continue."
                  : "This password reset link is malformed, invalid, or has already been used.")}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Button
            asChild
            size="lg"
            className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Link to="/auth/forgot-password">Request a new reset email</Link>
          </Button>
        </CardContent>

        <CardFooter className="border-t border-border/50 pt-4">
          <Link
            to="/auth/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Link>
        </CardFooter>
      </AuthLayoutShell>
    );
  }

  return (
    <AuthLayoutShell announcement={announcement}>
      <ResetPasswordForm
        token={token}
        onSuccess={handleSuccess}
        onTokenRejected={(status, message) => {
          setRejectedState({ status, message });
          setAnnouncement(
            message ??
              (status === "expired"
                ? "Reset link expired."
                : "Reset link invalid.")
          );
        }}
        onAnnouncement={setAnnouncement}
      />
    </AuthLayoutShell>
  );
}
