"use client";

import { useRef } from "react";
import { Check, Loader2, Scissors, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPageRange, parsePageRange } from "../page-range";
import type { Field } from "../types";
import { PageCanvas, usePageSizes, usePdfDocument } from "./pdf-view";

type Pick = NonNullable<Field["pick"]>;

const THUMB = 140;
const CARD: Record<Pick, string> = {
  some: "border-primary bg-primary/15",
  order: "border-ok bg-ok/15",
  remove: "border-alarm bg-alarm/15",
  cut: "border-dashed border-primary bg-primary/15",
};
const BADGE: Record<Pick, string> = {
  some: "bg-primary text-primary-foreground",
  order: "bg-ok text-background",
  remove: "bg-alarm text-background",
  cut: "bg-primary text-primary-foreground",
};

function chosenPages(value: string, total: number): number[] {
  if (!value.trim()) return [];
  try {
    return [...new Set(parsePageRange(value, total))];
  } catch {
    return []; // half-typed ranges are normal while typing; running the tool reports real mistakes
  }
}

/** Choose pages by clicking their pictures. The value is the same text a person could type ("1-3, 5"). */
export function PagePicker({ file, id, value, onChange, pick, turn = 0, placeholder }: {
  file: File;
  id: string;
  value: string;
  onChange: (value: string) => void;
  pick: Pick;
  turn?: number;
  placeholder?: string;
}) {
  const { doc, error } = usePdfDocument(file);
  const sizes = usePageSizes(doc);
  const last = useRef(-1);
  if (error) return <p className="text-sm text-muted-foreground">{error}</p>;
  if (!sizes.length) return <p className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Drawing pages…</p>;

  const chosen = chosenPages(value, sizes.length);
  const set = (pages: number[]) => onChange(formatPageRange(pick === "order" ? pages : [...pages].sort((a, b) => a - b)));
  const click = (i: number, range: boolean) => {
    const from = last.current;
    last.current = i;
    if (range && from >= 0) {
      const start = Math.min(from, i);
      const between = Array.from({ length: Math.abs(i - from) + 1 }, (_, k) => start + k);
      return set([...new Set([...chosen, ...between])]);
    }
    set(chosen.includes(i) ? chosen.filter((p) => p !== i) : [...chosen, i]);
  };
  const all = sizes.map((_, i) => i);
  const presets: [string, number[]][] = pick === "cut"
    ? [["Clear", []]]
    : [["All", all], ["Odd", all.filter((i) => i % 2 === 0)], ["Even", all.filter((i) => i % 2 === 1)], ["None", []]];
  const isLast = (i: number) => i === sizes.length - 1;
  const summary = pick === "cut" ? `${chosen.filter((p) => !isLast(p)).length + 1} parts` : `${chosen.length} of ${sizes.length} pages`;
  const icon = { some: <Check className="size-4" />, remove: <Trash2 className="size-3.5" />, cut: <Scissors className="size-3.5" />, order: null }[pick];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {presets.map(([label, pages]) => <Button key={label} type="button" size="sm" variant="outline" onClick={() => set(pages)}>{label}</Button>)}
        <Input id={id} aria-label="Page numbers" className="h-8 w-40 sm:w-64" value={value} placeholder={placeholder} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
        <span aria-live="polite" className="text-sm tabular-nums text-muted-foreground">{summary}</span>
      </div>
      <ol className="grid max-h-[65vh] grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 overflow-y-auto rounded-lg bg-muted/50 p-3">
        {sizes.map((s, i) => {
          const at = chosen.indexOf(i);
          const on = at >= 0;
          const scale = THUMB / Math.max(s.w, s.h);
          return (
            <li key={i}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={`Page ${i + 1}`}
                disabled={pick === "cut" && isLast(i)} // nothing left to cut off
                onClick={(e) => click(i, e.shiftKey)}
                className={`relative flex w-full flex-col items-center gap-2 rounded-lg border-2 p-2 transition-colors ${on ? CARD[pick] : "border-transparent bg-card enabled:hover:border-primary/40"}`}
              >
                <span className="grid place-items-center" style={{ height: THUMB }}>
                  <span className={`block shadow transition-transform max-sm:scale-75 ${pick === "remove" && on ? "opacity-35" : ""}`} style={turn && (on || chosen.length === 0) ? { transform: `rotate(${turn}deg)` } : undefined}>
                    <PageCanvas doc={doc} index={i} width={s.w * scale} height={s.h * scale} />
                  </span>
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">{i + 1}{pick === "cut" && ` · Part ${chosen.filter((c) => c < i).length + 1}`}</span>
                {on && <span className={`absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full text-xs font-bold ${BADGE[pick]}`}>{icon ?? at + 1}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground">Click pages, or hold Shift for a range. You can also type numbers: 1-3, 5, 8-</p>
    </div>
  );
}
