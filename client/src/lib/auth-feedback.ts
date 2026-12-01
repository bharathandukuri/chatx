import { useCallback, useEffect, useState } from "react";
import type { AxiosError } from "axios";
import { RESPONSE_CODE, type ApiResponse } from "../types/api.ts";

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
      label: "8+ chars",
      met: password.length >= 8,
    },
    {
      id: "case",
      label: "Upper & lower",
      met: /[a-z]/.test(password) && /[A-Z]/.test(password),
    },
    {
      id: "number",
      label: "Number",
      met: /\d/.test(password),
    },
    {
      id: "symbol",
      label: "Symbol",
      met: /[^a-zA-Z0-9\s]/.test(password),
    },
  ];

  const metCount = requirements.filter((req) => req.met).length;
  const isTooShort = password.length > 0 && password.length < 8;
  const score =
    password.length === 0 ? 0 : isTooShort ? 1 : Math.max(1, metCount);

  if (password.length === 0) {
    return {
      score: 0,
      label: "At least 8 characters",
      barClassName: "bg-muted",
      requirements,
    };
  }
  if (isTooShort) {
    return {
      score: 1,
      label: "Too short",
      barClassName: "bg-destructive",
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
    barClassName: "bg-teal-600 dark:bg-teal-400",
    requirements,
  };
}
