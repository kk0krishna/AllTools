"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Search, ShieldCheck, Star } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { saveJson } from "@/tools/office/shared/storage";
import { FREQUENT, GROUPS, TOOLS } from "./catalog";
import { HandoffContext } from "./components/handoff";
import { ToolRunner } from "./components/ToolRunner";
import type { ToolDef } from "./types";

const FAVORITES_KEY = "toolverse.pdf.favorites";

const subscribeHash = (notify: () => void) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};
const listeners = new Set<() => void>();
const subscribeFavorites = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};
const readFavorites = () => {
  try {
    return window.localStorage.getItem(FAVORITES_KEY) ?? "[]";
  } catch {
    return "[]";
  }
};

function useFavorites(): [string[], (id: string) => void] {
  const raw = useSyncExternalStore(subscribeFavorites, readFavorites, () => "[]");
  const list = useMemo<string[]>(() => {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  }, [raw]);
  const toggle = (id: string) => {
    saveJson(FAVORITES_KEY, list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
    listeners.forEach((l) => l());
  };
  return [list, toggle];
}

function Tile({ tool, favorite, onFavorite }: { tool: ToolDef; favorite: boolean; onFavorite: () => void }) {
  const { icon: Icon, title, desc } = tool;
  const inner = (
    <>
      <Icon className="size-8 text-foreground/80 transition-transform group-hover:-translate-y-0.5" strokeWidth={1.5} />
      <span className="text-sm leading-tight font-medium">{title}</span>
    </>
  );
  const cls = "flex min-h-28 flex-col items-center justify-center gap-3 rounded-lg border bg-card px-3 py-4 text-center transition-colors hover:border-foreground/40 hover:bg-muted/60";
  return (
    <li className="group relative">
      {tool.href ? <Link href={tool.href} title={desc} className={cls}>{inner}</Link> : <a href={`#${tool.id}`} title={desc} className={cls}>{inner}</a>}
      <button
        type="button"
        onClick={onFavorite}
        aria-pressed={favorite}
        aria-label={favorite ? `Remove ${title} from favorites` : `Add ${title} to favorites`}
        className="absolute top-0 right-0 p-2 text-muted-foreground/60 hover:text-foreground"
      >
        <Star className={`size-4 ${favorite ? "fill-amber-400 text-amber-500" : ""}`} />
      </button>
    </li>
  );
}

function matches(tool: ToolDef, words: string[]) {
  const text = `${tool.title} ${tool.desc} ${tool.keywords ?? ""} ${tool.group}`.toLowerCase();
  return words.every((w) => text.includes(w));
}

const anchor = (group: string) => `group-${group.toLowerCase().replace(/[^a-z]+/g, "-")}`;

function Hub() {
  const [query, setQuery] = useState("");
  const [favorites, toggle] = useFavorites();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const byId = (ids: string[]) => ids.flatMap((id) => TOOLS.find((t) => t.id === id) ?? []);
  const sections: [string, ToolDef[]][] = words.length
    ? [["Search results", TOOLS.filter((t) => matches(t, words)).sort((a, b) => Number(matches({ ...b, desc: "" }, words)) - Number(matches({ ...a, desc: "" }, words)))]]
    : [["Favorites", byId(favorites)], ["Frequently used", byId(FREQUENT)], ...GROUPS.map((g): [string, ToolDef[]] => [g, TOOLS.filter((t) => t.group === g)])];
  const visible = sections.filter(([name, list]) => list.length > 0 || name === "Search results");
  return (
    <div className="space-y-10">
      <header className="space-y-5 pt-6 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">PDF Toolkit</h1>
        <p className="mx-auto max-w-2xl text-muted-foreground">{TOOLS.length} free tools for PDFs: edit, sign, convert, merge, split, protect and more. They run in your browser, so your files are never uploaded.</p>
        <label className="relative mx-auto block max-w-md">
          <span className="sr-only">Search PDF tools</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search, e.g. word to pdf" className="h-12 w-full rounded-full border bg-background pr-4 pl-11 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40" />
        </label>
        {!words.length && (
          <nav aria-label="Tool categories" className="flex flex-wrap justify-center gap-2">
            {visible.map(([name]) => (
              <button key={name} type="button" onClick={() => document.getElementById(anchor(name))?.scrollIntoView({ behavior: "smooth" })} className="rounded-full border px-4 py-1.5 text-sm transition-colors hover:bg-muted">{name}</button>
            ))}
          </nav>
        )}
      </header>
      {visible.map(([name, list]) => (
        <section key={name} id={anchor(name)} aria-label={name} className="scroll-mt-24 space-y-4">
          <h2 className="text-center text-xl font-semibold">{name}</h2>
          {list.length > 0 ? (
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {list.map((t) => <Tile key={t.id} tool={t} favorite={favorites.includes(t.id)} onFavorite={() => toggle(t.id)} />)}
            </ul>
          ) : <p className="text-center text-muted-foreground">No tool found for “{query}”.</p>}
        </section>
      ))}
    </div>
  );
}

function ToolPage({ tool }: { tool: ToolDef }) {
  const related = TOOLS.filter((t) => t.group === tool.group && t.id !== tool.id).slice(0, 6);
  const View = tool.view;
  return (
    <div className="space-y-6 pt-4">
      <Button variant="ghost" onClick={() => { window.location.hash = ""; window.scrollTo(0, 0); }}><ArrowLeft /> All PDF tools</Button>
      <header className="space-y-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{tool.title}</h1>
        <p className="mx-auto max-w-2xl text-muted-foreground">{tool.desc}</p>
      </header>
      <div className={View ? "" : "mx-auto max-w-5xl"}>{View ? <View /> : <ToolRunner tool={tool} />}</div>
      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-4" /> Everything runs on your device. Nothing is uploaded.</p>
      <nav aria-label="Related tools" className="flex flex-wrap justify-center gap-2 border-t pt-6">
        {related.map((t) => t.href
          ? <Link key={t.id} href={t.href} className="rounded-full border px-4 py-1.5 text-sm hover:bg-muted">{t.title}</Link>
          : <a key={t.id} href={`#${t.id}`} className="rounded-full border px-4 py-1.5 text-sm hover:bg-muted">{t.title}</a>)}
      </nav>
    </div>
  );
}

/** Each tool has its own address (#merge, #edit...), so it can be bookmarked and Back works. */
export function PdfToolkitTool() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
  const tool = TOOLS.find((t) => t.id === hash && !t.href);
  const [carried, setCarried] = useState<{ id: string; files: File[] }>({ id: "", files: [] });
  const handoff = {
    id: hash,
    files: carried.id === hash ? carried.files : [],
    open: (id: string, files: File[]) => {
      setCarried({ id, files });
      window.location.hash = id;
      window.scrollTo(0, 0);
    },
  };
  return (
    <HandoffContext value={handoff}>
      <div className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">{tool ? <ToolPage key={tool.id} tool={tool} /> : <Hub />}</div>
    </HandoffContext>
  );
}

export default PdfToolkitTool;
