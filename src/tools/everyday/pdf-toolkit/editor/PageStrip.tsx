"use client";

import { ArrowDown, ArrowUp, FilePlus2, RotateCw, Trash2 } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { PageCanvas } from "../components/pdf-view";
import type { EditorPage } from "./model";
import { newId } from "./tools";

const THUMB = 96;

/** CSS that puts a page of w × h (already scaled) upright inside its rotated outline. */
export function rotation(page: EditorPage, scale: number) {
  const [w, h] = [page.w * scale, page.h * scale];
  const move = { 0: "", 90: `translate(${h}px,0)`, 180: `translate(${w}px,${h}px)`, 270: `translate(0,${w}px)` }[page.rotate];
  const side = page.rotate % 180 !== 0;
  return {
    outer: { width: side ? h : w, height: side ? w : h },
    inner: { width: w, height: h, transformOrigin: "0 0", transform: `${move} rotate(${page.rotate}deg)` },
  };
}

export function PageStrip({ doc, pages, current, editable, onSelect, onChange }: {
  doc: PDFDocumentProxy;
  pages: EditorPage[];
  current: string;
  editable: boolean;
  onSelect: (id: string) => void;
  onChange: (pages: EditorPage[]) => void;
}) {
  const swap = (i: number, j: number) => {
    const next = [...pages];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const button = "rounded p-1 hover:bg-muted disabled:opacity-30";
  return (
    <ol aria-label="Pages" className="flex shrink-0 gap-3 overflow-auto border-b p-3 md:w-40 md:flex-col md:border-r md:border-b-0">
      {pages.map((p, i) => {
        const scale = THUMB / Math.max(p.w, p.h);
        const css = rotation(p, scale);
        return (
          <li key={p.id} className="flex shrink-0 flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => onSelect(p.id)}
              aria-label={`Page ${i + 1}`}
              aria-current={p.id === current ? "page" : undefined}
              className={`overflow-hidden rounded-sm border-2 ${p.id === current ? "border-blue-600" : "border-border hover:border-foreground/40"}`}
            >
              <div style={css.outer}><div style={css.inner}><PageCanvas doc={doc} index={p.source} width={p.w * scale} height={p.h * scale} /></div></div>
            </button>
            <span className="text-xs tabular-nums text-muted-foreground">{i + 1}</span>
            {editable && p.id === current && (
              <span className="flex">
                <button type="button" className={button} aria-label="Move page earlier" disabled={i === 0} onClick={() => swap(i, i - 1)}><ArrowUp className="size-3.5" /></button>
                <button type="button" className={button} aria-label="Move page later" disabled={i === pages.length - 1} onClick={() => swap(i, i + 1)}><ArrowDown className="size-3.5" /></button>
                <button type="button" className={button} aria-label="Rotate page" onClick={() => onChange(pages.map((q) => (q.id === p.id ? { ...q, rotate: ((q.rotate + 90) % 360) as EditorPage["rotate"] } : q)))}><RotateCw className="size-3.5" /></button>
                <button type="button" className={button} aria-label="Add blank page after this one" onClick={() => onChange([...pages.slice(0, i + 1), { id: newId(), source: -1, w: p.w, h: p.h, rotate: 0 }, ...pages.slice(i + 1)])}><FilePlus2 className="size-3.5" /></button>
                <button type="button" className={button} aria-label="Delete page" disabled={pages.length === 1} onClick={() => onChange(pages.filter((q) => q.id !== p.id))}><Trash2 className="size-3.5" /></button>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
