"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/feedback/ErrorState";
import { createLogger } from "@/lib/logger";

const log = createLogger("route-error");

/** Catches render errors in any route below the root layout (header and footer stay). */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    log.error("Unhandled route error", { message: error.message, digest: error.digest });
  }, [error]);

  return <ErrorState error={error} digest={error.digest} onRetry={reset} />;
}
