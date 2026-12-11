"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, type CategoryGroup } from "@/config/categories";
import { getIndexedTools, isGame, type IndexedTool } from "@/tools/catalog";
import { useTrendingTools } from "@/hooks/useTrendingTools";
import { triggerBeat } from "@/stores/pulse-store";
import { ToolIndexList } from "@/components/tools/ToolIndexList";

type Filter = "all" | "popular" | CategoryGroup;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All tools" },
  { id: "popular", label: "Most opened" },
  { id: "clinical", label: "Clinical" },
  { id: "utility", label: "Utilities" },
  { id: "games", label: "Games" },
];

function groupOf(item: IndexedTool): CategoryGroup | undefined {
  return CATEGORIES[item.tool.metadata.category as keyof typeof CATEGORIES]?.group;
}

export function IndexSection() {
  const [filter, setFilter] = useState<Filter>("all");
  const { data: trending = [] } = useTrendingTools();
  const all = getIndexedTools();

  const lists = useMemo<Record<Filter, IndexedTool[]>>(() => {
    const bySlug = new Map(all.map((item) => [item.tool.metadata.slug, item]));
    return {
      all: all.filter((item) => !isGame(item.tool)),
      popular: trending
        .map((tool) => bySlug.get(tool.metadata.slug))
        .filter((item): item is IndexedTool => item !== undefined),
      clinical: all.filter((item) => groupOf(item) === "clinical"),
      utility: all.filter((item) => groupOf(item) === "utility"),
      games: all.filter((item) => isGame(item.tool)),
    };
  }, [all, trending]);

  const visible = lists[filter];

  return (
    <section id="index" aria-labelledby="index-title" className="page-frame scroll-mt-20 py-20 sm:py-28">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-5">
          <h2 id="index-title" className="display-xl">
            The index
          </h2>
          <p className="mt-4 max-w-[40ch] text-muted-foreground">
            Numbered like a formulary and grouped by specialty. Filter the list, or type from anywhere with Ctrl&nbsp;K.
          </p>
        </div>
        <div role="group" aria-label="Filter the index" className="flex flex-wrap gap-2 lg:col-span-7 lg:justify-end">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className="chip"
              aria-pressed={filter === id}
              onClick={() => {
                setFilter(id);
                triggerBeat();
              }}
            >
              {label}
              <span className="chip__count">{lists[id].length}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Showing {visible.length} tools
      </p>
      <ToolIndexList items={visible} className="mt-10" />
    </section>
  );
}
