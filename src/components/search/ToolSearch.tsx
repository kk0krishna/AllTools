"use client";

/**
 * Tool search: an accessible combobox over the registry.
 *
 * - Ctrl/Cmd+K (or "/") focuses it from anywhere on the page.
 * - Arrow keys move through results, Enter opens, Escape clears.
 * - Every keystroke asks the rhythm strip for a beat.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { getCategoryLabel } from "@/config/categories";
import { useToolListings } from "@/hooks/useToolListings";
import { searchTools } from "@/tools/listing";
import { triggerBeat } from "@/stores/pulse-store";
import { cn } from "@/lib/utils";

const MAX_RESULTS = 8;
const IDLE_MS = 2500;

interface ToolSearchProps {
  className?: string;
  autoFocus?: boolean;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

export function ToolSearch({ className, autoFocus }: ToolSearchProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const [idle, setIdle] = useState(false);
  const { data: tools, isError } = useToolListings(idle || query !== "");
  const results = useMemo(() => searchTools(query, tools ?? []).slice(0, MAX_RESULTS), [query, tools]);
  const showList = open && query.trim().length > 0;
  const fieldRef = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<{ left: number; top: number; width: number } | null>(null);

  // The list lives in a <body> portal so animated/transformed ancestors (their own stacking
  // contexts) and later page sections can never paint over it; keep it glued to the field.
  useLayoutEffect(() => {
    if (!showList) return;
    const place = () => {
      const r = fieldRef.current?.getBoundingClientRect();
      if (r) setRect({ left: r.left, top: r.bottom + 8, width: r.width });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [showList]);

  // Fetch the list once the page has settled, so the first search is instant and works offline later.
  useEffect(() => {
    const timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const shortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
      const slash = event.key === "/" && !isTypingTarget(event.target);
      if (shortcut || slash) {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const go = (index: number) => {
    const tool = results[index];
    if (!tool) return;
    setOpen(false);
    if (tool.externalUrl) window.location.assign(tool.externalUrl);
    else router.push(tool.href);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setOpen(true);
        setActiveIndex((index) => (results.length ? (index + 1) % results.length : 0));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex((index) => (results.length ? (index - 1 + results.length) % results.length : 0));
        break;
      case "Enter":
        if (showList) {
          event.preventDefault();
          go(activeIndex);
        }
        break;
      case "Escape":
        if (query) setQuery("");
        else inputRef.current?.blur();
        setOpen(false);
        break;
    }
  };

  const activeId = showList && results[activeIndex] ? `${listboxId}-${activeIndex}` : undefined;

  return (
    <div className={cn("relative", className)}>
      <label htmlFor={`${listboxId}-input`} className="sr-only">
        Search tools
      </label>
      <div ref={fieldRef} className="group flex items-center gap-3 rounded-[var(--radius)] border border-foreground/80 bg-card px-4 transition-[box-shadow,border-color] duration-200 focus-within:border-foreground focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--signal)_18%,transparent)]">
        <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          id={`${listboxId}-input`}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          value={query}
          placeholder="Search: MELD, CURB-65, eGFR, QR…"
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
            setOpen(true);
            triggerBeat();
          }}
          onFocus={() => {
            setIdle(true);
            setOpen(true);
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-14 w-full min-w-0 bg-transparent text-base font-medium text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-foreground"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : (
          <kbd className="meta hidden shrink-0 rounded border border-border px-1.5 py-0.5 sm:inline-block">Ctrl K</kbd>
        )}
      </div>

      {showList && rect && createPortal(
      <div
        id={listboxId}
        role="listbox"
        aria-label="Matching tools"
        hidden={!showList || !rect}
        style={rect ? { left: rect.left, top: rect.top, width: rect.width, maxHeight: `calc(100vh - ${Math.round(rect.top)}px - 16px)` } : undefined}
        className="fixed z-[1000] overflow-y-auto rounded-[var(--radius)] border border-border bg-popover text-popover-foreground shadow-[0_24px_48px_-24px_rgb(0_0_0/0.45)]"
      >
        {!tools ? (
          <p className="px-4 py-5 text-sm text-muted-foreground">{isError ? "The list of tools did not load. Check your connection." : "Loading the list…"}</p>
        ) : results.length === 0 ? (
          <p className="px-4 py-5 text-sm text-muted-foreground">
            Nothing matches &ldquo;{query.trim()}&rdquo;. Try a condition, a score or a file type.
          </p>
        ) : (
          results.map((tool, index) => (
            <div
              key={tool.slug}
              id={`${listboxId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => go(index)}
              className={cn(
                "flex cursor-pointer items-baseline justify-between gap-4 border-b border-border px-4 py-3 last:border-b-0",
                index === activeIndex && "bg-foreground text-background",
              )}
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold">{tool.name}</span>
                <span className={cn("block truncate text-sm", index === activeIndex ? "opacity-70" : "text-muted-foreground")}>
                  {tool.description}
                </span>
              </span>
              <span className={cn("meta shrink-0", index === activeIndex && "text-signal")}>
                {getCategoryLabel(tool.category)}
              </span>
            </div>
          ))
        )}
      </div>,
      document.body,
      )}
    </div>
  );
}
