import { AxiosError } from "axios";
import { toast } from "sonner";

type ErrorPayload = {
  message?: unknown;
  code?: unknown;
};

/**
 * Checks whether an API error represents an invalid current-password check.
 */
export function isInvalidPasswordError(err: unknown): boolean {
  if (!(err instanceof AxiosError)) return false;
  const data = err.response?.data as ErrorPayload | undefined;
  return data?.code === "INVALID_CREDENTIALS";
}

/**
 * Extracts a server-provided error message from an AxiosError payload,
 * or falls back to `fallbackMessage` when missing or for non-Axios errors.
 */
export function getApiErrorMessage(
  err: unknown,
  fallbackMessage: string
): string {
  if (err instanceof AxiosError) {
    const data = err.response?.data as ErrorPayload | undefined;
    const serverMessage =
      typeof data?.message === "string" ? data.message.trim() : "";
    if (serverMessage) {
      return serverMessage;
    }
  }

  return fallbackMessage;
}

/**
 * Resolves an API error message and always surfaces an error toast.
 */
export function showApiError(
  err: unknown,
  fallbackMessage: string,
  notify: (message: string) => unknown = toast.error
): string {
  const message = getApiErrorMessage(err, fallbackMessage);
  notify(message);
  return message;
}
