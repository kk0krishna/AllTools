/**
 * Minimal structured logger.
 *
 * One place to route diagnostics, so a reporting service (Sentry, Firebase
 * Crashlytics, etc.) can be plugged in later without touching call sites.
 * Debug output is silenced in production builds.
 */

type LogContext = Record<string, unknown>;

const isProduction = process.env.NODE_ENV === "production";

function format(scope: string, message: string): string {
  return `[${scope}] ${message}`;
}

export function createLogger(scope: string) {
  return {
    debug(message: string, context?: LogContext) {
      if (!isProduction) console.debug(format(scope, message), context ?? "");
    },
    warn(message: string, context?: LogContext) {
      console.warn(format(scope, message), context ?? "");
    },
    error(message: string, context?: LogContext) {
      console.error(format(scope, message), context ?? "");
    },
  };
}

export type Logger = ReturnType<typeof createLogger>;
