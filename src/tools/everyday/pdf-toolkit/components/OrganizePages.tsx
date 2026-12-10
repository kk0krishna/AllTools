"use client";

import { useEffect, useState } from "react";
import { ArrowDownUp, ArrowLeft, ArrowRight, CopyPlus, FilePlus2, Loader2, Redo2, RotateCw, Trash2, Undo2 } from "lucide-react";
import { PDFDocument, degrees, type PDFPage } from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import { baseName, friendlyPdfError, loadPdf, pdfBlob, type OutputFile } from "../engine";
import { rotation } from "../editor/PageStrip";
import type { EditorPage } from "../editor/model";
import { newId } from "../editor/tools";
import { PDF } from "../types";
import { useHandoff } from "./handoff";
import { ACTION, ActionBar, AddTile, DropZone, ErrorNote, FileBox, accepts } from "./parts";
import { Results } from "./Results";
import { PageCanvas, usePdfDocument } from "./pdf-view";

interface Source {
  id: string;
  file: File;
}
interface Tile extends EditorPage {
  from: string; // Source id, "" = blank
}

const THUMB_SIZES = { sm: 120, md: 155, lg: 205 } as const;
type ThumbSize = keyof typeof THUMB_SIZES;

/** Opens one source file and reports its pages once. */
function Loader({ source, onReady, onError }: {
  source: Source;
  onReady: (source: Source, doc: PDFDocumentProxy, tiles: Tile[]) => void;
  onError: (source: Source, message: string) => void;
}) {
  const { doc, error } = usePdfDocument(source.file);
  useEffect(() => {
    if (error) onError(source, error);
    if (!doc) return;
    let alive = true;
    void (async () => {
      const tiles: Tile[] = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const { width, height } = (await doc.getPage(n)).getViewport({ scale: 1 });
        tiles.push({ id: newId(), from: source.id, source: n - 1, w: width, h: height, rotate: 0 });
      }
      if (alive) onReady(source, doc, tiles);
    })().catch((e) => alive && onError(source, friendlyPdfError(e)));
    return () => {
      alive = false;
    };
    // The callbacks only set state, so a new identity does not matter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, error, source]);
  return null;
}

async function build(sources: Source[], tiles: Tile[]): Promise<OutputFile> {
  const out = await PDFDocument.create();
  const pageOf = new Map<string, PDFPage>();
  for (const { id, file } of sources) {
    const mine = tiles.filter((t) => t.from === id);
    if (mine.length === 0) continue;
    const src = await loadPdf(file);
    // One copy call per file, so shared fonts and pictures are stored once. Duplicated pages need their own call.
    const wanted = [...new Set(mine.map((t) => t.source))];
    const copies = new Map((await out.copyPages(src, wanted)).map((p, i) => [wanted[i], p]));
    for (const t of mine) {
      const page = copies.get(t.source) ?? (await out.copyPages(src, [t.source]))[0];
      copies.delete(t.source);
      if (t.rotate) page.setRotation(degrees((page.getRotation().angle + t.rotate) % 360));
      pageOf.set(t.id, page);
    }
  }
  for (const t of tiles) out.addPage(pageOf.get(t.id) ?? [t.w, t.h]);
  const name = sources.length === 1 ? `${baseName(sources[0].file.name)}_organized.pdf` : "assembled.pdf";
  return { name, blob: pdfBlob(await out.save({ useObjectStreams: true })) };
}

export function OrganizePages() {
  const handoff = useHandoff();
  const [sources, setSources] = useState<Source[]>(() => handoff.files.map((file) => ({ id: newId(), file })));
  const [docs, setDocs] = useState<Record<string, PDFDocumentProxy>>({});
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [past, setPast] = useState<Tile[][]>([]);
  const [future, setFuture] = useState<Tile[][]>([]);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [thumbSize, setThumbSize] = useState<ThumbSize>("md");
  const [dragging, setDragging] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState<OutputFile | null>(null);

  const thumbPx = THUMB_SIZES[thumbSize];
  const gridCols: Record<ThumbSize, string> = {
    sm: "grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]",
    md: "grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]",
    lg: "grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))]",
  };

  const addFiles = (files: File[]) => {
    const good = files.filter((f) => accepts(f, PDF));
    setError(good.length < files.length ? `Skipped ${files.length - good.length} file(s) that are not PDFs.` : "");
    setOutput(null);
    setSources((s) => [...s, ...good.map((file) => ({ id: newId(), file }))]);
  };
  const change = (next: Tile[]) => {
    setPast((p) => [...p.slice(-24), tiles]);
    setFuture([]);
    setTiles(next);
    setOutput(null);
  };
  const undo = () => {
    if (past.length === 0) return;
    setFuture((f) => [tiles, ...f]);
    setTiles(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    setOutput(null);
  };
  const redo = () => {
    if (future.length === 0) return;
    setPast((p) => [...p, tiles]);
    setTiles(future[0]);
    setFuture((f) => f.slice(1));
    setOutput(null);
  };
  /** Act on the selection, or on this one page when it is not part of it. */
  const targets = (id?: string) => (id && !picked.has(id) ? new Set([id]) : picked);
  const rotate = (id?: string) => change(tiles.map((t) => (targets(id).has(t.id) ? { ...t, rotate: ((t.rotate + 90) % 360) as Tile["rotate"] } : t)));
  const remove = (id?: string) => {
    const gone = targets(id);
    change(tiles.filter((t) => !gone.has(t.id)));
    setPicked(new Set());
  };
  const move = (i: number, j: number) => {
    const next = [...tiles];
    const [t] = next.splice(i, 1);
    next.splice(j, 0, t);
    change(next);
  };
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };
  const reset = () => {
    setSources([]);
    setDocs({});
    setPast([]);
    setFuture([]);
    setTiles([]);
    setOutput(null);
    setPicked(new Set());
  };
  const save = async (list: Tile[]) => {
    setBusy(true);
    setError("");
    try {
      setOutput(await build(sources, list));
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setBusy(false);
    }
  };

  const loading = sources.some((s) => !docs[s.id]);
  const small = "rounded p-1 hover:bg-muted disabled:opacity-30";
  return (
    <div className="space-y-4">
      {sources.map((s) => (
        <Loader
          key={s.id}
          source={s}
          onReady={(src, doc, list) => {
            setDocs((d) => ({ ...d, [src.id]: doc }));
            setTiles((t) => (t.some((x) => x.from === src.id) ? t : [...t, ...list]));
          }}
          onError={(src, message) => {
            setError(`${src.file.name}: ${message}`);
            setSources((list) => list.filter((x) => x.id !== src.id));
          }}
        />
      ))}
      {sources.length === 0 && <DropZone accept={PDF} multi onFiles={addFiles} hint="… or drop one or more PDFs here" />}
      {loading && tiles.length === 0 && <p className="flex items-center justify-center gap-2 py-24 text-muted-foreground"><Loader2 className="size-5 animate-spin" /> Opening…</p>}
      <ErrorNote>{error}</ErrorNote>
      {output && <Results result={{ files: [output] }} onBack={() => setOutput(null)} onReset={reset} />}
      {tiles.length > 0 && !output && (
        <>
        <FileBox onFiles={addFiles} className="space-y-4 p-3 sm:p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-auto text-muted-foreground">
              {tiles.length} pages{picked.size > 0 && `, ${picked.size} selected`}. Drag pages to reorder; click to select.
            </span>
            <div className="inline-flex rounded-md border bg-background p-0.5 text-xs">
              {(["sm", "md", "lg"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setThumbSize(sz)}
                  className={`rounded px-2 py-1 uppercase transition-colors ${thumbSize === sz ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {sz}
                </button>
              ))}
            </div>
            <Button size="icon-sm" variant="outline" aria-label="Undo" title="Undo" disabled={past.length === 0} onClick={undo}><Undo2 /></Button>
            <Button size="icon-sm" variant="outline" aria-label="Redo" title="Redo" disabled={future.length === 0} onClick={redo}><Redo2 /></Button>
            <Button size="sm" variant="outline" disabled={tiles.length < 2} onClick={() => change([...tiles].reverse())} title="Reverse page order"><ArrowDownUp /> Reverse</Button>
            <Button size="sm" variant="outline" onClick={() => setPicked(picked.size === tiles.length ? new Set() : new Set(tiles.map((t) => t.id)))}>{picked.size === tiles.length ? "Select none" : "Select all"}</Button>
            <Button size="sm" variant="outline" disabled={picked.size === 0} onClick={() => rotate()}><RotateCw /> Rotate</Button>
            <Button size="sm" variant="outline" disabled={picked.size === 0} onClick={() => remove()}><Trash2 /> Delete</Button>
            <Button size="sm" variant="outline" disabled={picked.size === 0 || busy || loading} onClick={() => save(tiles.filter((t) => picked.has(t.id)))}>Save only selected</Button>
          </div>
          <ol className={`grid ${gridCols[thumbSize]} gap-3`}>
            {tiles.map((t, i) => {
              const scale = thumbPx / Math.max(t.w, t.h);
              const css = rotation(t, scale);
              const on = picked.has(t.id);
              const sourceIndex = sources.findIndex((s) => s.id === t.from);
              return (
                <li
                  key={t.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", t.id); // Firefox needs data to start a drag
                    setDragging(t.id);
                  }}
                  onDragEnd={() => setDragging("")}
                  onDragOver={(e) => dragging && e.preventDefault()}
                  onDrop={(e) => {
                    if (!dragging) return;
                    e.preventDefault();
                    move(tiles.findIndex((x) => x.id === dragging), i);
                  }}
                  className={`relative flex flex-col items-center gap-2 rounded-lg border-2 p-2 transition-colors ${on ? "border-primary bg-primary/15" : "border-transparent bg-card hover:border-primary/40"} ${dragging === t.id ? "opacity-40" : ""}`}
                >
                  {sources.length > 1 && sourceIndex >= 0 && (
                    <span className="absolute top-1.5 left-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground" title={sources[sourceIndex].file.name}>
                      File {sourceIndex + 1}
                    </span>
                  )}
                  <button type="button" onClick={() => toggle(t.id)} aria-pressed={on} aria-label={`Page ${i + 1}`} className="grid place-items-center" style={{ height: thumbPx }}>
                    <div style={css.outer} className="shadow"><div style={css.inner}><PageCanvas doc={docs[t.from] ?? null} index={t.source} width={t.w * scale} height={t.h * scale} /></div></div>
                  </button>
                  <div className="flex items-center">
                    <button type="button" className={small} aria-label={`Move page ${i + 1} back`} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowLeft className="size-4" /></button>
                    <span className="min-w-6 text-center text-xs font-medium tabular-nums">{i + 1}</span>
                    <button type="button" className={small} aria-label={`Move page ${i + 1} forward`} disabled={i === tiles.length - 1} onClick={() => move(i, i + 1)}><ArrowRight className="size-4" /></button>
                    <button type="button" className={small} aria-label={`Rotate page ${i + 1}`} onClick={() => rotate(t.id)}><RotateCw className="size-4" /></button>
                    <button type="button" className={small} aria-label={`Duplicate page ${i + 1}`} onClick={() => change([...tiles.slice(0, i + 1), { ...t, id: newId() }, ...tiles.slice(i + 1)])}><CopyPlus className="size-4" /></button>
                    <button type="button" className={small} aria-label={`Insert blank page after ${i + 1}`} onClick={() => change([...tiles.slice(0, i + 1), { ...t, id: newId(), from: "", source: -1, rotate: 0 }, ...tiles.slice(i + 1)])}><FilePlus2 className="size-4" /></button>
                    <button type="button" className={small} aria-label={`Delete page ${i + 1}`} onClick={() => remove(t.id)}><Trash2 className="size-4" /></button>
                  </div>
                </li>
              );
            })}
            <li><AddTile accept={PDF} onFiles={addFiles} height={thumbPx + 48} /></li>
          </ol>
        </FileBox>
        <ActionBar>
          <Button className={ACTION} disabled={busy || loading} onClick={() => save(tiles)}>
            {(busy || loading) && <Loader2 className="animate-spin" />} {loading ? "Reading files…" : "Save PDF"}
          </Button>
        </ActionBar>
        </>
      )}
    </div>
  );
}
