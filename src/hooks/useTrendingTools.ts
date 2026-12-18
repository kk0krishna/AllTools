"use client";

import { useQuery } from "@tanstack/react-query";
import { FEATURED_SLUGS } from "@/config/featured";
import { fetchMostViewedSlugs } from "@/services/tool-stats.service";

const TRENDING_LIMIT = 8;

/**
 * Slugs of the most-opened tools, merged with the curated featured list.
 *
 * Server state lives in React Query (cached for the session, retried once,
 * never refetched on focus). Until data arrives, or if Firestore is not
 * configured, callers get the curated list, so the UI never waits on it.
 */
export function useTrendingTools() {
  return useQuery<readonly string[]>({
    queryKey: ["tool-stats", "most-viewed", TRENDING_LIMIT],
    queryFn: async () => {
      const result = await fetchMostViewedSlugs(TRENDING_LIMIT);
      if (!result.ok) {
        if (result.error.code === "not_configured") return FEATURED_SLUGS;
        throw result.error;
      }
      return [...new Set([...FEATURED_SLUGS, ...result.data])].slice(0, TRENDING_LIMIT);
    },
    placeholderData: () => FEATURED_SLUGS,
    staleTime: 10 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
