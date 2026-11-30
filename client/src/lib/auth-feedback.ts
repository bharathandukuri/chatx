import { useCallback, useEffect, useState } from "react";
import type { AxiosError } from "axios";
import { RESPONSE_CODE, type ApiResponse } from "@/types/api";

export const DEFAULT_RESEND_COOLDOWN_SECONDS = 60;

export function getAuthErrorMessage(err: unknown, fallback: string): string {
  const axiosErr = err as AxiosError<ApiResponse> | undefined;
  const status = axiosErr?.response?.status;
  const code = axiosErr?.response?.data?.code;
  const serverMsg = axiosErr?.response?.data?.message;

  if (status === 429 || code === RESPONSE_CODE.TOO_MANY_REQUESTS) {
    return "Too many attempts right now. Please wait a moment and try again.";
  }

  return serverMsg || fallback;
}

export function useCooldown(defaultSeconds = DEFAULT_RESEND_COOLDOWN_SECONDS) {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft]);

  const startCooldown = useCallback(
    (seconds = defaultSeconds) => {
      setSecondsLeft(Math.max(0, Math.floor(seconds)));
    },
    [defaultSeconds]
  );

  return {
    secondsLeft,
    isCoolingDown: secondsLeft > 0,
    startCooldown,
  };
}

export interface PasswordRequirement {
  id: string;
  label: string;
  met: boolean;
}

export interface PasswordStrengthResult {
  score: number; // 0 to 4
  label: string;
  barClassName: string;
  requirements: PasswordRequirement[];
}

export function evaluatePasswordStrength(
  password: string
): PasswordStrengthResult {
  const requirements: PasswordRequirement[] = [
    {
      id: "length",
      label: "At least 8 characters",
      met: password.length >= 8,
    },
    {
      id: "case",
      label: "Uppercase and lowercase letters",
      met: /[a-z]/.test(password) && /[A-Z]/.test(password),
    },
    {
      id: "number",
      label: "At least one number",
      met: /\d/.test(password),
    },
    {
      id: "symbol",
      label: "At least one special character",
      met: /[^a-zA-Z0-9\s]/.test(password),
    },
  ];

  const metCount = requirements.filter((req) => req.met).length;
  const score = password.length === 0 ? 0 : Math.max(1, metCount);

  if (password.length === 0) {
    return {
      score: 0,
      label: "Enter a password",
      barClassName: "bg-muted",
      requirements,
    };
  }
  if (score === 1) {
    return {
      score,
      label: "Weak",
      barClassName: "bg-destructive",
      requirements,
    };
  }
  if (score === 2) {
    return {
      score,
      label: "Fair",
      barClassName: "bg-amber-500",
      requirements,
    };
  }
  if (score === 3) {
    return {
      score,
      label: "Good",
      barClassName: "bg-sky-500",
      requirements,
    };
  }
  return {
    score: 4,
    label: "Strong",
    barClassName: "bg-emerald-500",
    requirements,
  };
}
