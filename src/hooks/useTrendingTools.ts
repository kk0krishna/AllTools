"use client";

import { useQuery } from "@tanstack/react-query";
import { getFeaturedTools, getToolsBySlugs } from "@/tools/catalog";
import type { ToolEntry } from "@/tools/types";
import { fetchMostViewedSlugs } from "@/services/tool-stats.service";

const TRENDING_LIMIT = 8;

/**
 * Most-opened tools, merged with the curated featured list.
 *
 * Server state lives in React Query (cached for the session, retried once,
 * never refetched on focus). Until data arrives, or if Firestore is not
 * configured, callers get the curated list, so the UI never waits on it.
 */
export function useTrendingTools() {
  return useQuery<ToolEntry[]>({
    queryKey: ["tool-stats", "most-viewed", TRENDING_LIMIT],
    queryFn: async () => {
      const featured = getFeaturedTools();
      const result = await fetchMostViewedSlugs(TRENDING_LIMIT);
      if (!result.ok) {
        if (result.error.code === "not_configured") return featured.slice(0, TRENDING_LIMIT);
        throw result.error;
      }
      const merged = [...featured];
      for (const tool of getToolsBySlugs(result.data)) {
        if (!merged.some((entry) => entry.metadata.slug === tool.metadata.slug)) merged.push(tool);
      }
      return merged.slice(0, TRENDING_LIMIT);
    },
    placeholderData: () => getFeaturedTools().slice(0, TRENDING_LIMIT),
    staleTime: 10 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
