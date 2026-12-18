"use client";

/** A category's list with a filter box and, where it holds tools from several subjects, a chip for each. */
import { useId, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { getCategoryLabel } from "@/config/categories";
import { searchTools, type ToolListing } from "@/tools/listing";
import { ToolIndexList } from "./ToolIndexList";

/** Shorter lists are read faster than they are filtered. */
const FILTER_FROM = 12;

export function CategoryIndex({ tools }: { tools: ToolListing[] }) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [home, setHome] = useState<string | null>(null);

  const homes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { category } of tools) counts.set(category, (counts.get(category) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [tools]);

  if (tools.length < FILTER_FROM) return <ToolIndexList items={tools} hideCategory={homes.length === 1} />;

  const inHome = home ? tools.filter((tool) => tool.category === home) : tools;
  const visible = query.trim() ? searchTools(query, inHome) : inHome;

  return (
    <>
      <label htmlFor={inputId} className="flex max-w-xl items-center gap-3 rounded-[var(--radius)] border border-input bg-card px-4 focus-within:border-foreground">
        <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">Filter this list</span>
        <input
          id={inputId}
          type="search"
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder={`Filter ${tools.length} tools`}
          onChange={(event) => setQuery(event.target.value)}
          className="h-12 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      </label>
      {homes.length > 1 && (
        <div role="group" aria-label="Filter by subject" className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="chip" aria-pressed={home === null} onClick={() => setHome(null)}>
            All
            <span className="chip__count">{tools.length}</span>
          </button>
          {homes.map(([id, count]) => (
            <button key={id} type="button" className="chip" aria-pressed={home === id} onClick={() => setHome(id)}>
              {getCategoryLabel(id)}
              <span className="chip__count">{count}</span>
            </button>
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        Showing {visible.length} tools
      </p>
      <ToolIndexList items={visible} hideCategory={homes.length === 1} className="mt-8" emptyMessage="Nothing here matches. Try a shorter word." />
    </>
  );
}
