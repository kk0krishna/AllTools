/**
 * Shared error model.
 *
 * Code that can fail returns a `Result` (or throws an `AppError`) so callers
 * always get a machine-readable `code` plus a message that is safe to show
 * to a visitor. Raw library errors never reach the UI.
 */

export type AppErrorCode =
  | "network"
  | "timeout"
  | "http"
  | "not_configured"
  | "validation"
  | "auth"
  | "unknown";

const USER_MESSAGES: Record<AppErrorCode, string> = {
  network: "We couldn't reach the server. Check your connection and try again.",
  timeout: "The request took too long. Try again in a moment.",
  http: "The server returned an error. Try again in a moment.",
  not_configured: "This feature isn't set up on this deployment yet.",
  validation: "Some of the details look wrong. Check the highlighted fields.",
  auth: "Sign-in didn't complete. Try again.",
  unknown: "Something went wrong. Try again.",
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly userMessage: string;
  readonly cause?: unknown;

  constructor(code: AppErrorCode, message?: string, options?: { cause?: unknown; userMessage?: string }) {
    super(message ?? USER_MESSAGES[code]);
    this.name = "AppError";
    this.code = code;
    this.userMessage = options?.userMessage ?? USER_MESSAGES[code];
    this.cause = options?.cause;
  }
}

/** Normalises anything thrown into an `AppError`. */
export function toAppError(error: unknown, fallback: AppErrorCode = "unknown"): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof DOMException && error.name === "AbortError") {
    return new AppError("timeout", error.message, { cause: error });
  }
  if (error instanceof TypeError) {
    // fetch() rejects with TypeError on network failure
    return new AppError("network", error.message, { cause: error });
  }
  const message = error instanceof Error ? error.message : String(error);
  return new AppError(fallback, message, { cause: error });
}

/** The visitor-safe message for any thrown value. */
export function getUserMessage(error: unknown): string {
  return toAppError(error).userMessage;
}

/** Envelope returned by services: success with data, or failure with an error. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };

export const ok = <T,>(data: T): Result<T> => ({ ok: true, data });
export const fail = <T = never,>(error: AppError): Result<T> => ({ ok: false, error });
