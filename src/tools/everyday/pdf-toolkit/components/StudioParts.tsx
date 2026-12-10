"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileSearch, Loader2, Maximize2, Minimize2, Plus, Search, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchPdfText, type SearchHit } from "../lib/detect-bookmarks";
import { PageCanvas } from "./pdf-view";

export const STUDIO_ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

/** Open the browser print dialog for a PDF blob using a hidden iframe, with a tab fallback. */
export function printPdfBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const frame = document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.src = url;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    setTimeout(() => {
      frame.remove();
      URL.revokeObjectURL(url);
    }, 60_000);
  };
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      cleanup();
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
      cleanup();
    }
  };
  document.body.appendChild(frame);
}

/** Lazy page thumbnail browser for the studio left sidebar. */
export function ThumbnailGridPanel({
  doc,
  sizes,
  currentPage,
  onSelectPage,
}: {
  doc: PDFDocumentProxy;
  sizes: { w: number; h: number }[];
  currentPage: number;
  onSelectPage: (page: number) => void;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      <div className="grid grid-cols-2 gap-2.5">
        {sizes.map((s, idx) => {
          const pageNum = idx + 1;
          const active = pageNum === currentPage;
          const w = 112;
          const h = (w * s.h) / s.w;
          return (
            <button
              key={pageNum}
              type="button"
              onClick={() => onSelectPage(pageNum)}
              aria-current={active ? "page" : undefined}
              className={`group flex flex-col items-center gap-1.5 rounded-lg border-2 p-2 transition-colors ${
                active ? "border-primary bg-primary/10" : "border-border/70 bg-background/60 hover:border-primary/40 hover:bg-muted/60"
              }`}
            >
              <div className="overflow-hidden rounded-sm shadow-sm ring-1 ring-black/10">
                <PageCanvas doc={doc} index={idx} width={w} height={h} />
              </div>
              <span className={`text-xs font-medium tabular-nums ${active ? "text-primary" : "text-muted-foreground"}`}>
                {pageNum}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Full-text search panel for jumping to pages or turning hits into bookmarks. */
export function TextSearchPanel({
  doc,
  onSelectPage,
  onBookmarkHit,
}: {
  doc: PDFDocumentProxy;
  onSelectPage: (page: number) => void;
  onBookmarkHit?: (page: number, text: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [hits, setHits] = useState<SearchHit[] | null>(null);

  const runSearch = async () => {
    if (!query.trim()) {
      setHits(null);
      return;
    }
    setBusy(true);
    try {
      setHits(await searchPdfText(doc, query));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form
        className="flex items-center gap-1.5 border-b p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch();
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find text in PDF…"
            className="h-8 pl-8 text-xs"
            aria-label="Search text in PDF"
          />
        </div>
        <Button type="submit" size="sm" variant="secondary" disabled={busy || !query.trim()} className="h-8 px-2.5 text-xs">
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : "Find"}
        </Button>
      </form>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {hits === null && !busy && (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-xs text-muted-foreground">
            <FileSearch className="size-7 opacity-40" />
            <p>Search headings, keywords, or page numbers across all {doc.numPages} pages.</p>
          </div>
        )}
        {hits && hits.length === 0 && (
          <p className="px-3 py-8 text-center text-xs text-muted-foreground">No matches found for &ldquo;{query}&rdquo;.</p>
        )}
        {hits && hits.length > 0 && (
          <ul className="space-y-1">
            {hits.map((hit, idx) => (
              <li key={`${hit.page}-${idx}`} className="group flex items-start gap-1 rounded-md border border-transparent hover:border-border hover:bg-muted/60">
                <button
                  type="button"
                  onClick={() => onSelectPage(hit.page)}
                  className="min-w-0 flex-1 px-2.5 py-2 text-left text-xs leading-relaxed"
                >
                  <span className="mr-1.5 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                    p.{hit.page}
                  </span>
                  <span className="text-foreground/90">{hit.snippet}</span>
                </button>
                {onBookmarkHit && (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    title="Add search result as bookmark"
                    aria-label={`Bookmark page ${hit.page}`}
                    onClick={() => onBookmarkHit(hit.page, query.trim())}
                    className="mt-1 mr-1 shrink-0 opacity-70 hover:opacity-100"
                  >
                    <Plus className="size-3.5" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Zoomable single-page PDF stage with fit-width calculation. */
export function PdfPageStage({
  doc,
  sizes,
  currentPage,
  zoom,
  topRightOverlay,
}: {
  doc: PDFDocumentProxy;
  sizes: { w: number; h: number }[];
  currentPage: number;
  zoom: number; // 0 = fit width
  topRightOverlay?: React.ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(720);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => setStageWidth(Math.max(260, el.clientWidth - 40));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const idx = Math.max(0, Math.min(sizes.length - 1, currentPage - 1));
  const size = sizes[idx] ?? { w: 595, h: 842 };
  const fitScale = Math.max(0.35, Math.min(2.2, stageWidth / size.w));
  const scale = zoom || fitScale;

  return (
    <div ref={stageRef} className="relative min-h-0 min-w-0 flex-1 overflow-auto bg-muted/80">
      <div className="flex min-h-full w-max min-w-full items-start justify-center p-4 sm:p-6">
        <div className="relative shrink-0 overflow-hidden rounded-sm bg-white shadow-xl ring-1 ring-black/15">
          <PageCanvas doc={doc} index={idx} width={size.w * scale} height={size.h * scale} />
          {topRightOverlay && <div className="absolute top-2.5 right-2.5 z-10">{topRightOverlay}</div>}
        </div>
      </div>
    </div>
  );
}

/** Shared compact Page + Zoom toolbar cluster matching studio layout. */
export function PageZoomControls({
  currentPage,
  totalPages,
  zoom,
  fitScale,
  isFullscreen,
  onPageChange,
  onZoomChange,
  onToggleFullscreen,
}: {
  currentPage: number;
  totalPages: number;
  zoom: number;
  fitScale: number;
  isFullscreen: boolean;
  onPageChange: (p: number) => void;
  onZoomChange: (z: number) => void;
  onToggleFullscreen: () => void;
}) {
  const [editingPage, setEditingPage] = useState(false);
  const [draftPage, setDraftPage] = useState(String(currentPage));

  const effective = zoom || fitScale;
  const stepZoom = (dir: 1 | -1) => {
    if (dir > 0) onZoomChange(STUDIO_ZOOMS.find((z) => z > effective + 0.02) ?? 3);
    else onZoomChange(STUDIO_ZOOMS.findLast((z) => z < effective - 0.02) ?? 0.5);
  };

  const commitPage = () => {
    setEditingPage(false);
    const n = Number.parseInt(draftPage, 10);
    if (Number.isFinite(n) && n >= 1 && n <= totalPages) onPageChange(n);
  };

  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label={isFullscreen ? "Exit browser fullscreen" : "Enter browser fullscreen"}
        title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
        onClick={onToggleFullscreen}
      >
        {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
      </Button>
      <span className="mx-0.5 hidden h-4 w-px bg-border sm:inline-block" />
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label="Previous page"
        title="Previous page"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
      >
        <ChevronLeft className="size-4" />
      </Button>
      <form
        className="flex items-center gap-1 text-xs tabular-nums"
        onSubmit={(e) => {
          e.preventDefault();
          commitPage();
        }}
      >
        <input
          type="text"
          inputMode="numeric"
          aria-label="Current page"
          value={editingPage ? draftPage : String(currentPage)}
          onFocus={() => {
            setDraftPage(String(currentPage));
            setEditingPage(true);
          }}
          onChange={(e) => setDraftPage(e.target.value)}
          onBlur={commitPage}
          className="h-7 w-11 rounded border bg-background px-1.5 text-center text-xs font-medium"
        />
        <span className="text-muted-foreground">/ {totalPages}</span>
      </form>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label="Next page"
        title="Next page"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
      >
        <ChevronRight className="size-4" />
      </Button>
      <span className="mx-0.5 hidden h-4 w-px bg-border sm:inline-block" />
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Zoom out" title="Zoom out" onClick={() => stepZoom(-1)}>
        <ZoomOut className="size-4" />
      </Button>
      <button
        type="button"
        onClick={() => onZoomChange(0)}
        title="Reset to fit width"
        className="min-w-11 rounded px-1.5 py-1 text-xs font-medium tabular-nums hover:bg-muted"
      >
        {zoom === 0 ? "Fit" : `${Math.round(effective * 100)}%`}
      </button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Zoom in" title="Zoom in" onClick={() => stepZoom(1)}>
        <ZoomIn className="size-4" />
      </Button>
    </div>
  );
}
