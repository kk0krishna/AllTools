"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { createLogger } from "@/lib/logger";
import { recordPageView } from "@/services/tool-stats.service";

const log = createLogger("analytics");

/** Records one page view per client-side navigation. Failures are logged, never thrown. */
export function useAnalytics(): void {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    if (!pathname) return;
    let cancelled = false;

    recordPageView({ pathname, search }).then((result) => {
      if (!cancelled && !result.ok && result.error.code !== "not_configured") {
        log.warn("Page view not recorded", { code: result.error.code, message: result.error.message });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [pathname, search]);
}
