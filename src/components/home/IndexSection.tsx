"use client";

import { useState } from "react";
import { getCategory, isClinical } from "@/config/categories";
import { isGame, type ToolListing } from "@/tools/listing";
import { useToolListings } from "@/hooks/useToolListings";
import { useTrendingTools } from "@/hooks/useTrendingTools";
import { triggerBeat } from "@/stores/pulse-store";
import { ToolIndexList } from "@/components/tools/ToolIndexList";

const FILTERS = {
  popular: { label: "Most opened", holds: () => false },
  all: { label: "All tools", holds: (tool: ToolListing) => !isGame(tool) },
  clinical: { label: "Clinical", holds: (tool: ToolListing) => isClinical(getCategory(tool.category)) },
  utility: { label: "Utilities", holds: (tool: ToolListing) => getCategory(tool.category)?.group === "utility" },
  games: { label: "Games", holds: isGame },
} as const;

export type IndexFilter = keyof typeof FILTERS;

const FILTER_IDS = Object.keys(FILTERS) as IndexFilter[];

/** Rows drawn before "Show all". */
const FIRST_ROWS = 40;

interface IndexSectionProps {
  /** The featured tools, so the list is there before anything else has loaded. */
  featured: ToolListing[];
  counts: Record<Exclude<IndexFilter, "popular">, number>;
}

export function IndexSection({ featured, counts }: IndexSectionProps) {
  const [filter, setFilter] = useState<IndexFilter>("popular");
  const [showAll, setShowAll] = useState(false);
  const { data: trending = [] } = useTrendingTools();
  // The full list is needed for another filter, or when a popular tool is not among the featured ones.
  const known = new Set(featured.map((tool) => tool.slug));
  const needsAll = filter !== "popular" || trending.some((slug) => !known.has(slug));
  const { data: listings, isError, refetch } = useToolListings(needsAll);

  const pool = listings ?? featured;
  const popular = trending.flatMap((slug) => pool.find((tool) => tool.slug === slug) ?? []);
  const matching = filter === "popular" ? popular : (listings ?? []).filter(FILTERS[filter].holds);
  const visible = showAll ? matching : matching.slice(0, FIRST_ROWS);
  const waiting = filter !== "popular" && !listings;

  return (
    <section id="index" aria-labelledby="index-title" className="page-frame scroll-mt-20 py-20 sm:py-28">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-5">
          <h2 id="index-title" className="display-xl">
            The index
          </h2>
          <p className="mt-4 max-w-[40ch] text-muted-foreground">
            Numbered like a formulary and grouped by subject. Filter the list, or type from anywhere with Ctrl&nbsp;K.
          </p>
        </div>
        <div role="group" aria-label="Filter the index" className="flex flex-wrap gap-2 lg:col-span-7 lg:justify-end">
          {FILTER_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className="chip"
              aria-pressed={filter === id}
              onClick={() => {
                setFilter(id);
                setShowAll(false);
                triggerBeat();
              }}
            >
              {FILTERS[id].label}
              {id !== "popular" && <span className="chip__count">{counts[id]}</span>}
            </button>
          ))}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {waiting ? "Loading the list" : `Showing ${visible.length} of ${matching.length} tools`}
      </p>
      {waiting ? (
        <div className="mt-10 border-y border-border py-10 text-muted-foreground">
          {isError ? (
            <>
              The list did not load.{" "}
              <button type="button" onClick={() => refetch()} className="text-foreground underline underline-offset-4">
                Try again
              </button>
            </>
          ) : (
            "Loading the list…"
          )}
        </div>
      ) : (
        <ToolIndexList items={visible} className="mt-10" />
      )}
      {visible.length < matching.length && (
        <button type="button" onClick={() => setShowAll(true)} className="chip mt-8">
          Show all {matching.length}
        </button>
      )}
    </section>
  );
}
