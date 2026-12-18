"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchToolListings } from "@/services/tool-listings.service";
import type { ToolListing } from "@/tools/listing";

/** Every tool on the site, fetched once per visit when `enabled` first turns true. */
export function useToolListings(enabled: boolean) {
  return useQuery<ToolListing[]>({
    queryKey: ["tool-listings"],
    queryFn: async () => {
      const result = await fetchToolListings();
      if (!result.ok) throw result.error;
      return result.data;
    },
    enabled,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}
