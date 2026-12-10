"use client";

import { useEffect, useMemo, useReducer, useRef, useState, type DragEvent } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bold, Bookmark, BookmarkPlus, ChevronDown, ChevronRight,
  ChevronsDownUp, ChevronsUpDown, CornerDownRight, Download, FolderOpen, GripVertical, Hash, Italic,
  LayoutGrid, Loader2, PanelLeft, Pencil, Plus, Printer, Redo2, Save, Search, Sparkles, Trash2, Undo2, Upload, X,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { friendlyPdfError, type OutputFile } from "../engine";
import { parseOutline, serializeOutline, type OutlineEntry } from "../lib/booklet";
import { detectHeadingsFromPdf, readRichOutline } from "../lib/detect-bookmarks";
import { setBookmarks } from "../lib/page-ops";
import { newId } from "../editor/tools";
import { PDF } from "../types";
import { useHandoff } from "./handoff";
import { DropZone, ErrorNote, Modal } from "./parts";
import { usePageSizes, usePdfDocument } from "./pdf-view";
import { FullScreen } from "./preview";
import { Results } from "./Results";
import { PageZoomControls, PdfPageStage, TextSearchPanel, ThumbnailGridPanel, printPdfBlob } from "./StudioParts";

interface BookmarkItem extends OutlineEntry {
  id: string;
}

interface HistoryState {
  past: BookmarkItem[][];
  now: BookmarkItem[];
  future: BookmarkItem[][];
}

type HistoryAction =
  | { type: "commit"; next: BookmarkItem[] }
  | { type: "undo" }
  | { type: "redo" };

function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  switch (action.type) {
    case "commit":
      return { past: [...state.past.slice(-39), state.now], now: action.next, future: [] };
    case "undo": {
      if (state.past.length === 0) return state;
      const prev = state.past[state.past.length - 1];
      return { past: state.past.slice(0, -1), now: prev, future: [state.now, ...state.future] };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return { past: [...state.past, state.now], now: next, future: rest };
    }
  }
}

const withIds = (list: OutlineEntry[]): BookmarkItem[] => list.map((e) => ({ ...e, id: newId() }));

/** Return the exclusive end index of an item's contiguous descendant subtree. */
function subtreeEnd(items: BookmarkItem[], idx: number): number {
  const baseLevel = items[idx].level;
  let end = idx + 1;
  while (end < items.length && items[end].level > baseLevel) end++;
  return end;
}

/** Normalize levels so the first entry starts at 0 and depth increases by at most 1 per row. */
function normalizeLevels(items: BookmarkItem[]): BookmarkItem[] {
  const out: BookmarkItem[] = [];
  for (const item of items) {
    const prevLevel = out.at(-1)?.level ?? -1;
    out.push({ ...item, level: Math.max(0, Math.min(item.level, prevLevel + 1)) });
  }
  return out;
}

/** Toggle hierarchical numbering (e.g. "1. Intro", "1.1. Details") across the list. */
function toggleAutoNumber(items: BookmarkItem[]): BookmarkItem[] {
  const anyNumbered = items.some((b) => /^\d+(?:\.\d+)*\.?\s+/.test(b.title));
  if (anyNumbered) {
    return items.map((b) => ({ ...b, title: b.title.replace(/^\d+(?:\.\d+)*\.?\s+/, "") }));
  }
  const counters: number[] = [];
  return items.map((b) => {
    counters.length = b.level + 1;
    counters[b.level] = (counters[b.level] ?? 0) + 1;
    return { ...b, title: `${counters.join(".")}. ${b.title}` };
  });
}

/** Outer loader component for Bookmark PDF tool. */
export function BookmarkStudio() {
  const handoff = useHandoff();
  const [file, setFile] = useState<File | null>(handoff.files[0] ?? null);
  const { doc, error } = usePdfDocument(file);
  const sizes = usePageSizes(doc);
  const [loaded, setLoaded] = useState<{ doc: PDFDocumentProxy; items: BookmarkItem[] } | null>(null);

  useEffect(() => {
    if (!doc) return;
    let alive = true;
    void readRichOutline(doc)
      .then((entries) => alive && setLoaded({ doc, items: withIds(entries) }))
      .catch(() => alive && setLoaded({ doc, items: [] }));
    return () => {
      alive = false;
    };
  }, [doc]);

  if (!file || error) {
    return (
      <div className="space-y-4">
        <DropZone accept={PDF} multi={false} onFiles={(f) => setFile(f[0])} />
        <ErrorNote>{error}</ErrorNote>
      </div>
    );
  }

  if (!doc || sizes.length === 0 || loaded?.doc !== doc) {
    return (
      <p className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" /> Opening PDF & reading outline…
      </p>
    );
  }

  return (
    <BookmarkWorkspace
      key={file.name + file.size + file.lastModified}
      file={file}
      doc={doc}
      sizes={sizes}
      initialItems={loaded.items}
      onOpenFile={(nextFile) => setFile(nextFile)}
      onClose={() => setFile(null)}
    />
  );
}

function BookmarkWorkspace({
  file,
  doc,
  sizes,
  initialItems,
  onOpenFile,
  onClose,
}: {
  file: File;
  doc: PDFDocumentProxy;
  sizes: { w: number; h: number }[];
  initialItems: BookmarkItem[];
  onOpenFile: (file: File) => void;
  onClose: () => void;
}) {
  const handoff = useHandoff();
  const [history, dispatch] = useReducer(historyReducer, {
    past: [],
    now: initialItems,
    future: [],
  });
  const items = history.now;

  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(0); // 0 = fit width
  const [leftTab, setLeftTab] = useState<"bookmarks" | "thumbs" | "search">("bookmarks");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobilePane, setMobilePane] = useState<"sidebar" | "preview">("sidebar");
  const [selectedId, setSelectedId] = useState<string>(initialItems[0]?.id ?? "");
  const [editingId, setEditingId] = useState<string>("");
  const [draftTitle, setDraftTitle] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [dragId, setDragId] = useState<string>("");
  const [dropHint, setDropHint] = useState<{ id: string; mode: "before" | "nest" } | null>(null);
  const [detecting, setDetecting] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState<OutputFile | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const importInput = useRef<HTMLInputElement>(null);
  const openInput = useRef<HTMLInputElement>(null);
  const savedSnapshotRef = useRef<BookmarkItem[]>(initialItems);

  const commit = (next: BookmarkItem[]) => dispatch({ type: "commit", next: normalizeLevels(next) });
  const selectedIndex = items.findIndex((i) => i.id === selectedId);
  const selected = selectedIndex >= 0 ? items[selectedIndex] : null;

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (inField) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? "redo" : "undo" });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        dispatch({ type: "redo" });
      } else if (e.altKey && e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentPage((p) => Math.max(1, p - 1));
      } else if (e.altKey && e.key === "ArrowRight") {
        e.preventDefault();
        setCurrentPage((p) => Math.min(doc.numPages, p + 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc.numPages]);

  const hasChildren = useMemo(() => {
    const set = new Set<string>();
    items.forEach((b, i) => {
      if (i + 1 < items.length && items[i + 1].level > b.level) set.add(b.id);
    });
    return set;
  }, [items]);

  const visibleItems = useMemo(() => {
    const list: { item: BookmarkItem; index: number }[] = [];
    let hiddenBelow = Infinity;
    items.forEach((item, index) => {
      if (item.level <= hiddenBelow) hiddenBelow = Infinity;
      if (hiddenBelow !== Infinity) return;
      list.push({ item, index });
      if (collapsed.has(item.id)) hiddenBelow = item.level;
    });
    return list;
  }, [items, collapsed]);

  const updateSelected = (patch: Partial<BookmarkItem>) => {
    if (!selected) return;
    commit(items.map((b) => (b.id === selected.id ? { ...b, ...patch } : b)));
  };

  const addBookmark = (asChild: boolean, pageOverride?: number, titleOverride?: string) => {
    const page = pageOverride ?? currentPage;
    const baseIndex = selectedIndex >= 0 ? selectedIndex : items.length - 1;
    const parent = baseIndex >= 0 ? items[baseIndex] : null;
    const level = asChild && parent ? parent.level + 1 : parent ? parent.level : 0;
    const insertAt = parent ? subtreeEnd(items, baseIndex) : items.length;
    const entry: BookmarkItem = {
      id: newId(),
      title: titleOverride?.trim() || `Page ${page}`,
      page,
      level,
    };
    const next = [...items.slice(0, insertAt), entry, ...items.slice(insertAt)];
    commit(next);
    setSelectedId(entry.id);
    if (!titleOverride) {
      setEditingId(entry.id);
      setDraftTitle(entry.title);
    }
    if (asChild && parent) {
      setCollapsed((prev) => {
        const copy = new Set(prev);
        copy.delete(parent.id);
        return copy;
      });
    }
  };

  const moveSubtree = (dir: -1 | 1) => {
    if (selectedIndex < 0) return;
    const end = subtreeEnd(items, selectedIndex);
    const slice = items.slice(selectedIndex, end);
    const rest = [...items.slice(0, selectedIndex), ...items.slice(end)];
    if (dir === -1) {
      if (selectedIndex === 0) return;
      // Move before previous sibling at same or shallower level
      let target = selectedIndex - 1;
      while (target > 0 && items[target].level > items[selectedIndex].level) target--;
      commit([...rest.slice(0, target), ...slice, ...rest.slice(target)]);
    } else {
      if (end >= items.length) return;
      const nextSiblingEnd = subtreeEnd(items, end);
      const insertAt = nextSiblingEnd - slice.length;
      commit([...rest.slice(0, insertAt), ...slice, ...rest.slice(insertAt)]);
    }
  };

  const shiftIndent = (delta: -1 | 1) => {
    if (selectedIndex < 0) return;
    if (delta === -1 && items[selectedIndex].level === 0) return;
    if (delta === 1 && (selectedIndex === 0 || items[selectedIndex].level > items[selectedIndex - 1].level)) return;
    const end = subtreeEnd(items, selectedIndex);
    commit(
      items.map((b, i) =>
        i >= selectedIndex && i < end ? { ...b, level: Math.max(0, b.level + delta) } : b,
      ),
    );
  };

  const deleteSelected = () => {
    if (selectedIndex < 0) return;
    const end = subtreeEnd(items, selectedIndex);
    const next = [...items.slice(0, selectedIndex), ...items.slice(end)];
    commit(next);
    setSelectedId(next[Math.min(selectedIndex, next.length - 1)]?.id ?? "");
  };

  const handleDropBookmark = (targetId: string, mode: "before" | "nest") => {
    if (!dragId || dragId === targetId) return;
    const fromIdx = items.findIndex((b) => b.id === dragId);
    if (fromIdx < 0) return;
    const fromEnd = subtreeEnd(items, fromIdx);
    const targetOriginalIdx = items.findIndex((b) => b.id === targetId);
    if (targetOriginalIdx >= fromIdx && targetOriginalIdx < fromEnd) return; // cannot drop onto own descendant

    const block = items.slice(fromIdx, fromEnd);
    const remaining = [...items.slice(0, fromIdx), ...items.slice(fromEnd)];
    const targetIdx = remaining.findIndex((b) => b.id === targetId);
    if (targetIdx < 0) return;

    const targetItem = remaining[targetIdx];
    const desiredRootLevel = mode === "nest" ? targetItem.level + 1 : targetItem.level;
    const delta = desiredRootLevel - block[0].level;
    const shifted = block.map((b) => ({ ...b, level: Math.max(0, b.level + delta) }));
    const insertAt = mode === "nest" ? subtreeEnd(remaining, targetIdx) : targetIdx;
    commit([...remaining.slice(0, insertAt), ...shifted, ...remaining.slice(insertAt)]);
  };

  const runDetect = async () => {
    setError("");
    setNotice("");
    setDetecting(`Scanning 1 / ${doc.numPages}…`);
    try {
      const detected = await detectHeadingsFromPdf(doc, (done, total) => setDetecting(`Scanning ${done} / ${total}…`));
      if (detected.length === 0) {
        setNotice("No clear heading structure found automatically. Use + or Text Search to add bookmarks.");
      } else {
        const next = withIds(detected);
        commit(next);
        setSelectedId(next[0].id);
        setCollapsed(new Set());
        setNotice(`Detected ${next.length} heading${next.length === 1 ? "" : "s"} · Undo anytime.`);
      }
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setDetecting("");
    }
  };

  const exportOutlineText = () => {
    const text = serializeOutline(items);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${file.name.replace(/\.pdf$/i, "")}_bookmarks.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const importOutlineFile = async (picked?: File) => {
    if (!picked) return;
    setError("");
    try {
      const raw = await picked.text();
      if (picked.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(raw) as OutlineEntry[];
        if (!Array.isArray(parsed)) throw new Error("Invalid bookmark JSON file.");
        const cleaned = parsed.map((e) => ({
          title: String(e.title || "Untitled"),
          page: Math.max(1, Math.min(doc.numPages, Number(e.page) || 1)),
          level: Math.max(0, Number(e.level) || 0),
          bold: Boolean(e.bold),
          italic: Boolean(e.italic),
          color: e.color,
          url: e.url,
          namedDest: e.namedDest,
        }));
        const next = withIds(cleaned);
        commit(next);
        setSelectedId(next[0]?.id ?? "");
      } else {
        const parsed = parseOutline(raw, doc.numPages);
        const next = withIds(parsed);
        commit(next);
        setSelectedId(next[0]?.id ?? "");
      }
      setNotice("Bookmarks imported.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read outline file.");
    }
  };

  const savePdf = async () => {
    setBusy(true);
    setError("");
    try {
      const cleanEntries: OutlineEntry[] = items.map((item) => ({
        title: item.title,
        page: item.page,
        level: item.level,
        bold: item.bold,
        italic: item.italic,
        color: item.color,
        url: item.url,
        namedDest: item.namedDest,
      }));
      const res = await setBookmarks(file, cleanEntries);
      savedSnapshotRef.current = items;
      setOutput(res);
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    const dirty = history.past.length > 0 && savedSnapshotRef.current !== items;
    if (!dirty || window.confirm("Close without saving bookmark changes?")) onClose();
  };

  const toggleBrowserFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // Fullscreen API can be blocked inside sandboxed frames
    }
  };

  const activeSize = sizes[currentPage - 1] ?? { w: 595, h: 842 };
  const fitScaleEstimate = Math.max(0.4, Math.min(2.2, 680 / activeSize.w));
  const currentScale = zoom || fitScaleEstimate;
  const pageIsBookmarked = items.some((b) => b.page === currentPage);

  return (
    <FullScreen label={`Bookmark editor: ${file.name}`}>
      {/* Studio Top Bar */}
      <header className="flex flex-wrap items-center gap-1.5 border-b bg-card px-2.5 py-2 sm:gap-2 sm:px-3">
        <div className="flex items-center gap-1">
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Close bookmark editor" title="Close" onClick={handleClose}>
            <X className="size-4" />
          </Button>
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Open another PDF" title="Open another PDF" onClick={() => openInput.current?.click()}>
            <FolderOpen className="size-4" />
          </Button>
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Print PDF" title="Print PDF" onClick={() => printPdfBlob(file)}>
            <Printer className="size-4" />
          </Button>
          <span className="mx-0.5 h-4 w-px bg-border" />
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={history.past.length === 0} onClick={() => dispatch({ type: "undo" })}>
            <Undo2 className="size-4" />
          </Button>
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={history.future.length === 0} onClick={() => dispatch({ type: "redo" })}>
            <Redo2 className="size-4" />
          </Button>
        </div>

        <div className="hidden min-w-0 flex-1 items-center gap-2 lg:flex">
          <span className="truncate text-xs font-semibold text-foreground">{file.name}</span>
          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
            {items.length} {items.length === 1 ? "bookmark" : "bookmarks"}
          </span>
        </div>

        <div className="mx-auto flex items-center">
          <PageZoomControls
            currentPage={currentPage}
            totalPages={doc.numPages}
            zoom={zoom}
            fitScale={fitScaleEstimate}
            isFullscreen={isFullscreen}
            onPageChange={setCurrentPage}
            onZoomChange={setZoom}
            onToggleFullscreen={() => void toggleBrowserFullscreen()}
          />
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <select
            aria-label="Switch studio mode"
            value="bookmarks"
            onChange={(e) => {
              if (e.target.value !== "bookmarks") handoff.open(e.target.value, [file]);
            }}
            className="hidden h-8 rounded-md border bg-background px-2 text-xs font-medium sm:block"
          >
            <option value="bookmarks">Edit bookmarks</option>
            <option value="edit">Edit PDF</option>
            <option value="annotate">Annotate</option>
            <option value="assemble">Organize pages</option>
            <option value="view">PDF Reader</option>
          </select>

          <Button
            type="button"
            size="icon-sm"
            variant={sidebarOpen ? "secondary" : "ghost"}
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            onClick={() => setSidebarOpen((o) => !o)}
            className="hidden md:inline-flex"
          >
            <PanelLeft className="size-4" />
          </Button>

          <Button type="button" size="sm" onClick={() => void savePdf()} disabled={busy} className="h-8 rounded-full px-4 text-xs font-semibold sm:text-sm">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save PDF
          </Button>
        </div>
      </header>

      {/* Mobile Pane Switcher */}
      <div className="flex border-b bg-card px-3 py-1.5 md:hidden">
        <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-muted p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMobilePane("sidebar")}
            className={`rounded-md py-1.5 transition-colors ${mobilePane === "sidebar" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"}`}
          >
            Bookmarks ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("preview")}
            className={`rounded-md py-1.5 transition-colors ${mobilePane === "preview" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"}`}
          >
            Page {currentPage} / {doc.numPages}
          </button>
        </div>
      </div>

      {error && (
        <div className="border-b px-3 py-1.5">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Studio Sidebar */}
        {(sidebarOpen || mobilePane === "sidebar") && (
          <aside
            className={`flex min-h-0 shrink-0 flex-col border-r bg-card ${
              mobilePane === "sidebar" ? "w-full md:w-[23rem] lg:w-[25rem]" : "hidden md:flex md:w-[23rem] lg:w-[25rem]"
            } ${!sidebarOpen ? "md:hidden" : ""}`}
          >
            {/* 3 Navigation Tabs matching PDF24 */}
            <div role="tablist" aria-label="Sidebar views" className="grid grid-cols-3 border-b">
              {[
                { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
                { id: "thumbs", label: "Pages", icon: LayoutGrid },
                { id: "search", label: "Search", icon: Search },
              ].map(({ id, label, icon: Icon }) => {
                const active = leftTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    title={label}
                    onClick={() => setLeftTab(id as typeof leftTab)}
                    className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-medium transition-colors ${
                      active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-4" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>

            {leftTab === "bookmarks" && (
              <div className="flex min-h-0 flex-1 flex-col">
                {/* Outline Manipulation Toolbar */}
                <div className="space-y-2.5 border-b p-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Edit bookmarks</h2>
                    {notice && <span className="text-[11px] font-medium text-primary">{notice}</span>}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <Button type="button" size="icon-sm" variant="ghost" title="Add bookmark for current page" aria-label="Add bookmark" onClick={() => addBookmark(false)}>
                      <Plus className="size-4" />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Add sub-bookmark inside selected" aria-label="Add sub-bookmark" onClick={() => addBookmark(true)}>
                      <CornerDownRight className="size-4" />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Move bookmark up" aria-label="Move up" disabled={selectedIndex <= 0} onClick={() => moveSubtree(-1)}>
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Move bookmark down" aria-label="Move down" disabled={selectedIndex < 0 || subtreeEnd(items, selectedIndex) >= items.length} onClick={() => moveSubtree(1)}>
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Outdent level" aria-label="Outdent" disabled={!selected || selected.level === 0} onClick={() => shiftIndent(-1)}>
                      <ArrowLeft className="size-4" />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Indent as child" aria-label="Indent" disabled={selectedIndex <= 0 || (selected ? selected.level > items[selectedIndex - 1].level : true)} onClick={() => shiftIndent(1)}>
                      <ArrowRight className="size-4" />
                    </Button>

                    <span className="mx-0.5 h-4 w-px bg-border" />

                    <Button
                      type="button"
                      size="icon-sm"
                      variant={selected?.bold ? "secondary" : "ghost"}
                      title="Bold bookmark title"
                      aria-label="Bold"
                      disabled={!selected}
                      onClick={() => updateSelected({ bold: !selected?.bold })}
                    >
                      <Bold className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant={selected?.italic ? "secondary" : "ghost"}
                      title="Italic bookmark title"
                      aria-label="Italic"
                      disabled={!selected}
                      onClick={() => updateSelected({ italic: !selected?.italic })}
                    >
                      <Italic className="size-3.5" />
                    </Button>
                    <label
                      title="Bookmark text color"
                      className={`relative grid size-7 cursor-pointer place-items-center rounded-md border ${!selected ? "pointer-events-none opacity-40" : "hover:bg-muted"}`}
                    >
                      <span
                        className="size-4 rounded-xs border border-black/20"
                        style={{ backgroundColor: selected?.color || "#1e293b" }}
                      />
                      <input
                        type="color"
                        aria-label="Bookmark text color"
                        disabled={!selected}
                        value={selected?.color || "#1e293b"}
                        onChange={(e) => updateSelected({ color: e.target.value })}
                        className="sr-only"
                      />
                    </label>

                    <span className="mx-0.5 h-4 w-px bg-border" />

                    <Button type="button" size="icon-sm" variant="ghost" title="Delete selected bookmark" aria-label="Delete selected bookmark" disabled={!selected} onClick={deleteSelected} className="hover:text-alarm">
                      <X className="size-4" />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Clear all bookmarks" aria-label="Clear all bookmarks" disabled={items.length === 0} onClick={() => { commit([]); setSelectedId(""); }} className="hover:text-alarm">
                      <Trash2 className="size-3.5" />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Toggle auto-numbering (1., 1.1.)" aria-label="Auto-number bookmarks" disabled={items.length === 0} onClick={() => commit(toggleAutoNumber(items))}>
                      <Hash className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      title={collapsed.size > 0 ? "Expand all" : "Collapse all"}
                      aria-label="Expand or collapse all"
                      disabled={hasChildren.size === 0}
                      onClick={() => setCollapsed(collapsed.size > 0 ? new Set() : new Set(hasChildren))}
                    >
                      {collapsed.size > 0 ? <ChevronsUpDown className="size-3.5" /> : <ChevronsDownUp className="size-3.5" />}
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Export bookmarks (.txt)" aria-label="Export bookmarks" disabled={items.length === 0} onClick={exportOutlineText}>
                      <Download className="size-3.5" />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Import bookmarks (.txt or .json)" aria-label="Import bookmarks" onClick={() => importInput.current?.click()}>
                      <Upload className="size-3.5" />
                    </Button>
                  </div>

                  {/* Selected Bookmark Target / Link Inspector */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-muted-foreground">Target page</span>
                      <div className="flex gap-1">
                        <Input
                          type="number"
                          min={1}
                          max={doc.numPages}
                          disabled={!selected}
                          value={selected?.page ?? ""}
                          onChange={(e) => {
                            const p = Math.max(1, Math.min(doc.numPages, Number(e.target.value) || 1));
                            updateSelected({ page: p, url: undefined });
                          }}
                          className="h-7 px-2 text-xs tabular-nums"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!selected}
                          title={`Set target to current page (${currentPage})`}
                          onClick={() => updateSelected({ page: currentPage, url: undefined })}
                          className="h-7 px-2 text-[11px]"
                        >
                          p.{currentPage}
                        </Button>
                      </div>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-muted-foreground">Named destination</span>
                      <Input
                        disabled={!selected}
                        value={selected?.namedDest ?? ""}
                        placeholder="Optional dest…"
                        onChange={(e) => updateSelected({ namedDest: e.target.value || undefined })}
                        className="h-7 px-2 text-xs"
                      />
                    </label>
                    <label className="col-span-2 space-y-1">
                      <span className="text-[11px] font-medium text-muted-foreground">Web link (URL)</span>
                      <Input
                        disabled={!selected}
                        value={selected?.url ?? ""}
                        placeholder="https://… (overrides page jump when set)"
                        onChange={(e) => updateSelected({ url: e.target.value || undefined })}
                        className="h-7 px-2 text-xs"
                      />
                    </label>
                  </div>

                  {/* Auto-Detect Headings Button */}
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={Boolean(detecting)}
                    onClick={() => void runDetect()}
                    className="h-9 w-full justify-center gap-2 text-xs font-semibold"
                  >
                    {detecting ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5 text-signal" />}
                    {detecting || "Detect bookmarks automatically"}
                  </Button>

                  <p className="text-[11px] leading-snug text-muted-foreground">
                    Click a bookmark to go to its page; double-click or use the pen to rename. Drag dots to reorder or drop right to nest.
                  </p>
                </div>

                {/* Bookmark Tree List */}
                <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
                  {items.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center text-xs text-muted-foreground">
                      <Bookmark className="size-8 opacity-35" />
                      <p className="font-medium text-foreground">No bookmarks yet</p>
                      <p>Click <strong>Detect bookmarks automatically</strong> above or press <strong>+</strong> to add your first bookmark on page {currentPage}.</p>
                    </div>
                  ) : (
                    <ul className="space-y-0.5">
                      {visibleItems.map(({ item }) => {
                        const isSelected = item.id === selectedId;
                        const isEditing = item.id === editingId;
                        const isParent = hasChildren.has(item.id);
                        const isCollapsed = collapsed.has(item.id);
                        const hintHere = dropHint?.id === item.id ? dropHint.mode : null;

                        return (
                          <li
                            key={item.id}
                            draggable={!isEditing}
                            onDragStart={(e: DragEvent) => {
                              e.dataTransfer.effectAllowed = "move";
                              e.dataTransfer.setData("text/plain", item.id);
                              setDragId(item.id);
                            }}
                            onDragEnd={() => {
                              setDragId("");
                              setDropHint(null);
                            }}
                            onDragOver={(e: DragEvent) => {
                              if (!dragId || dragId === item.id) return;
                              e.preventDefault();
                              const rect = e.currentTarget.getBoundingClientRect();
                              const nest = e.clientX - rect.left > 72;
                              setDropHint({ id: item.id, mode: nest ? "nest" : "before" });
                            }}
                            onDrop={(e: DragEvent) => {
                              e.preventDefault();
                              if (dropHint) handleDropBookmark(item.id, dropHint.mode);
                              setDragId("");
                              setDropHint(null);
                            }}
                            style={{ paddingLeft: `${item.level * 14 + 4}px` }}
                            className={`group relative flex items-center gap-1 rounded-md py-1 pr-1.5 text-xs transition-colors ${
                              isSelected ? "bg-primary/12 text-foreground ring-1 ring-primary/35" : "hover:bg-muted/70"
                            } ${dragId === item.id ? "opacity-40" : ""} ${
                              hintHere === "before" ? "border-t-2 border-primary" : hintHere === "nest" ? "ring-2 ring-primary/60" : ""
                            }`}
                          >
                            <span className="cursor-grab text-muted-foreground/50 hover:text-muted-foreground active:cursor-grabbing" title="Drag to reorder or nest">
                              <GripVertical className="size-3.5" />
                            </span>

                            {isParent ? (
                              <button
                                type="button"
                                aria-label={isCollapsed ? "Expand children" : "Collapse children"}
                                onClick={() =>
                                  setCollapsed((prev) => {
                                    const next = new Set(prev);
                                    if (!next.delete(item.id)) next.add(item.id);
                                    return next;
                                  })
                                }
                                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                {isCollapsed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                              </button>
                            ) : (
                              <span className="w-4 shrink-0" />
                            )}

                            {isEditing ? (
                              <input
                                autoFocus
                                value={draftTitle}
                                onChange={(e) => setDraftTitle(e.target.value)}
                                onBlur={() => {
                                  if (draftTitle.trim()) updateSelected({ title: draftTitle.trim() });
                                  setEditingId("");
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    if (draftTitle.trim()) commit(items.map((b) => (b.id === item.id ? { ...b, title: draftTitle.trim() } : b)));
                                    setEditingId("");
                                  } else if (e.key === "Escape") {
                                    setEditingId("");
                                  }
                                }}
                                className="min-w-0 flex-1 rounded border bg-background px-1.5 py-0.5 text-xs"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedId(item.id);
                                  if (!item.url) setCurrentPage(item.page);
                                }}
                                onDoubleClick={() => {
                                  setSelectedId(item.id);
                                  setEditingId(item.id);
                                  setDraftTitle(item.title);
                                }}
                                style={item.color ? { color: item.color } : undefined}
                                className={`min-w-0 flex-1 truncate text-left leading-5 ${item.bold ? "font-semibold" : "font-normal"} ${item.italic ? "italic" : ""}`}
                                title={`${item.title} (${item.url ? item.url : `Page ${item.page}`})`}
                              >
                                {item.title}
                              </button>
                            )}

                            {!isEditing && (
                              <button
                                type="button"
                                aria-label={`Rename ${item.title}`}
                                title="Rename"
                                onClick={() => {
                                  setSelectedId(item.id);
                                  setEditingId(item.id);
                                  setDraftTitle(item.title);
                                }}
                                className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 hover:bg-muted hover:text-foreground"
                              >
                                <Pencil className="size-3" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(item.id);
                                if (!item.url) setCurrentPage(item.page);
                              }}
                              title={item.url ? item.url : `Jump to page ${item.page}`}
                              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                                item.url
                                  ? "bg-signal/15 text-signal"
                                  : isSelected
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {item.url ? "URL" : item.page}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {leftTab === "thumbs" && (
              <ThumbnailGridPanel
                doc={doc}
                sizes={sizes}
                currentPage={currentPage}
                onSelectPage={(p) => {
                  setCurrentPage(p);
                  setMobilePane("preview");
                }}
              />
            )}

            {leftTab === "search" && (
              <TextSearchPanel
                doc={doc}
                onSelectPage={(p) => {
                  setCurrentPage(p);
                  setMobilePane("preview");
                }}
                onBookmarkHit={(page, text) => {
                  setLeftTab("bookmarks");
                  addBookmark(false, page, text);
                  setNotice(`Bookmarked p.${page}`);
                }}
              />
            )}
          </aside>
        )}

        {/* Right Live PDF Canvas Stage */}
        <div className={`min-h-0 min-w-0 flex-1 flex-col ${mobilePane === "preview" ? "flex" : "hidden md:flex"}`}>
          <PdfPageStage
            doc={doc}
            sizes={sizes}
            currentPage={currentPage}
            zoom={zoom}
            topRightOverlay={
              <Button
                type="button"
                size="sm"
                variant={pageIsBookmarked ? "secondary" : "default"}
                onClick={() => addBookmark(false, currentPage)}
                title={`Bookmark page ${currentPage}`}
                className="h-8 gap-1.5 rounded-full px-3 text-xs shadow-md"
              >
                <BookmarkPlus className="size-3.5" />
                {pageIsBookmarked ? `p.${currentPage} bookmarked` : `Bookmark p.${currentPage}`}
              </Button>
            }
          />
          <div className="flex items-center justify-between border-t bg-card px-3 py-1.5 text-xs text-muted-foreground">
            <span className="tabular-nums">
              Page {currentPage} of {doc.numPages} · {Math.round(activeSize.w)} × {Math.round(activeSize.h)} pt
            </span>
            <span className="hidden tabular-nums sm:inline">Zoom {Math.round(currentScale * 100)}% · Alt+←/→ turn page</span>
          </div>
        </div>
      </div>

      {/* Hidden inputs for Open PDF and Import outline */}
      <input
        ref={openInput}
        type="file"
        accept={PDF}
        hidden
        aria-label="Open another PDF"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onOpenFile(picked);
          e.target.value = "";
        }}
      />
      <input
        ref={importInput}
        type="file"
        accept=".txt,.json,text/plain,application/json"
        hidden
        aria-label="Import outline file"
        onChange={(e) => {
          void importOutlineFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {output && (
        <Modal title="Bookmarks saved" onClose={() => setOutput(null)}>
          <Results result={{ files: [output] }} onBack={() => setOutput(null)} onReset={onClose} />
        </Modal>
      )}
    </FullScreen>
  );
}
