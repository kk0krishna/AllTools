"use client";

import { useEffect, useReducer, useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, FilePlus2, Loader2, Redo2, Save, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import { friendlyPdfError, pdfBlob, type OutputFile } from "../engine";
import { useHandoff } from "../components/handoff";
import { DropZone, ErrorNote, Modal } from "../components/parts";
import { Results } from "../components/Results";
import { FullScreen } from "../components/preview";
import { PageCanvas, usePdfDocument } from "../components/pdf-view";
import { toBitmap } from "../lib/images";
import { IMAGES, PDF } from "../types";
import { FormLayer } from "./FormLayer";
import { historyReducer, type Snapshot } from "./history";
import { ItemView } from "./ItemView";
import { PageStrip, rotation } from "./PageStrip";
import { PropertyBar } from "./PropertyBar";
import { SignaturePad } from "./SignaturePad";
import { exportEdits, type EditorPage, type FormValues, type Item } from "./model";
import { DEFAULT_LOOK, MODES, TOOLS, defaultSize, fitText, makeItem, newId, strokeBox, type EditorMode, type EditorTool } from "./tools";

async function blankPdf(): Promise<File> {
  const doc = await PDFDocument.create();
  doc.addPage([595.28, 841.89]);
  return new File([pdfBlob(await doc.save())], "document.pdf", { type: "application/pdf" });
}

export function PdfEditor({ mode }: { mode: EditorMode }) {
  const handoff = useHandoff();
  const [file, setFile] = useState<File | null>(handoff.files[0] ?? null);
  const { doc, error } = usePdfDocument(file);
  if (!file || error) {
    return (
      <div className="space-y-4">
        <DropZone accept={PDF} multi={false} onFiles={(f) => setFile(f[0])} />
        <ErrorNote>{error}</ErrorNote>
        {MODES[mode].blank && (
          <div className="text-center">
            <Button variant="outline" onClick={async () => setFile(await blankPdf())}><FilePlus2 /> Start with a blank page</Button>
          </div>
        )}
      </div>
    );
  }
  if (!doc) return <p className="flex items-center justify-center gap-2 py-24 text-muted-foreground"><Loader2 className="size-5 animate-spin" /> Opening…</p>;
  return <Workspace file={file} doc={doc} mode={mode} onClose={() => setFile(null)} />;
}

type Point = [number, number];
interface Gesture {
  type: "move" | "resize" | "create" | "stroke";
  id: string;
  start: Point;
  origin: Item;
  base: Snapshot;
  points: Point[];
}

const DRAG_MIN = 4;
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

function Workspace({ file, doc, mode, onClose }: { file: File; doc: PDFDocumentProxy; mode: EditorMode; onClose: () => void }) {
  const setup = MODES[mode];
  const [history, dispatch] = useReducer(historyReducer, { past: [], now: { pages: [], items: [] }, future: [] });
  const { pages, items } = history.now;
  const [currentId, setCurrentId] = useState("");
  const [tool, setTool] = useState<EditorTool>(setup.start);
  const [look, setLook] = useState(DEFAULT_LOOK);
  const [selectedId, setSelectedId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState<FormValues>({});
  const [hasForm, setHasForm] = useState(false);
  const [flatten, setFlatten] = useState(false);
  const [signing, setSigning] = useState(false);
  const [zoom, setZoom] = useState(0); // 0 = fit the width
  const [room, setRoom] = useState(600);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState<OutputFile | null>(null);
  const [saved, setSaved] = useState<{ of: Snapshot; form: FormValues } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const typingBase = useRef<Snapshot | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const list: EditorPage[] = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const { width, height } = (await doc.getPage(n)).getViewport({ scale: 1 });
        list.push({ id: newId(), source: n - 1, w: width, h: height, rotate: 0 });
      }
      const fields = await doc.getFieldObjects();
      if (!alive) return;
      dispatch({ type: "reset", snapshot: { pages: list, items: [] } });
      setCurrentId(list[0].id);
      setHasForm(Boolean(fields && Object.keys(fields).length));
    })().catch((e) => alive && setError(friendlyPdfError(e)));
    return () => {
      alive = false;
    };
  }, [doc]);

  const ready = pages.length > 0; // the stage only exists from then on
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ready]);

  const pageIndex = Math.max(0, pages.findIndex((p) => p.id === currentId));
  const page = pages[pageIndex] as EditorPage | undefined;
  const selected = items.find((i) => i.id === selectedId);

  const patch = (id: string, change: (i: Item) => Item, type: "apply" | "live" = "apply") =>
    dispatch({ type, change: (s) => ({ ...s, items: s.items.map((i) => (i.id === id ? fitText(change(i)) : i)) }) });
  const add = (item: Item, type: "apply" | "live" = "apply") => {
    dispatch({ type, change: (s) => ({ ...s, items: [...s.items, fitText(item)] }) });
    setSelectedId(item.id);
  };
  const remove = (id: string) => {
    dispatch({ type: "apply", change: (s) => ({ ...s, items: s.items.filter((i) => i.id !== id) }) });
    setSelectedId("");
  };
  const duplicate = (item: Item) => add({ ...item, id: newId(), x: item.x + 12, y: item.y + 12 });

  const startTyping = (id: string, base: Snapshot) => {
    typingBase.current = base;
    setEditingId(id);
    setSelectedId(id);
  };
  const stopTyping = () => {
    if (typingBase.current) dispatch({ type: "commit", base: typingBase.current });
    typingBase.current = null;
    setEditingId("");
  };
  const choose = (next: EditorTool) => {
    stopTyping();
    if (next === "signature") return setSigning(true);
    if (next === "image") return imageInput.current?.click();
    setTool(next);
    if (next !== "select") setSelectedId("");
  };
  const goTo = (id: string) => {
    stopTyping();
    setSelectedId("");
    setCurrentId(id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [role=dialog]")) {
        if (e.key === "Escape") target.blur();
        return;
      }
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
        e.preventDefault();
        dispatch({ type: key === "y" || e.shiftKey ? "redo" : "undo" });
      } else if (selected && (key === "delete" || key === "backspace")) {
        e.preventDefault();
        remove(selected.id);
      } else if (selected && key.startsWith("arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const [dx, dy] = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[key] ?? [0, 0];
        patch(selected.id, (i) => ({ ...i, x: i.x + dx, y: i.y + dy }));
      } else if (key === "escape") {
        setSelectedId("");
        setTool("select");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!page) return <ErrorNote>{error}</ErrorNote>;

  const shownWidth = page.rotate % 180 ? page.h : page.w;
  const scale = zoom || Math.min(1.25, Math.max(0.2, (room - 32) / shownWidth));
  const css = rotation(page, scale);

  /** Pointer position in page points, undoing zoom and rotation. */
  const locate = (e: PointerEvent): Point => {
    const r = overlay.current!.getBoundingClientRect();
    const u = (e.clientX - r.left) / r.width;
    const v = (e.clientY - r.top) / r.height;
    const [x, y] = { 0: [u, v], 90: [v, 1 - u], 180: [1 - u, 1 - v], 270: [1 - v, u] }[page.rotate];
    return [x * page.w, y * page.h];
  };

  const beginOnPage = (e: PointerEvent) => {
    if (e.button !== 0) return;
    if (editingId) stopTyping();
    if (tool === "select" || tool === "signature" || tool === "image") return setSelectedId("");
    e.preventDefault(); // keeps the focus for a text box created here
    const start = locate(e);
    const base = history.now;
    if (tool === "text") {
      const item = makeItem("text", page.id, look, { x: start[0], y: start[1] - look.size / 2 });
      add(item, "live");
      startTyping(item.id, base);
      return setTool("select");
    }
    if (tool === "check" || tool === "cross" || tool === "comment") {
      const [w, h] = defaultSize(tool);
      add(makeItem(tool, page.id, look, { x: start[0] - w / 2, y: start[1] - h / 2, w, h }));
      if (tool === "comment") setTool("select");
      return;
    }
    const stroke = tool === "draw" || tool === "line" || tool === "arrow";
    const item = makeItem(tool, page.id, look, stroke ? strokeBox([start, start]) : { x: start[0], y: start[1], w: 1, h: 1 });
    gesture.current = { type: stroke ? "stroke" : "create", id: item.id, start, origin: item, base, points: [start] };
    overlay.current!.setPointerCapture(e.pointerId);
    add(item, "live");
  };

  const grab = (item: Item) => (e: PointerEvent, type: "move" | "resize") => {
    if (e.button !== 0 || tool !== "select") return;
    e.stopPropagation();
    if (editingId) stopTyping();
    setSelectedId(item.id);
    gesture.current = { type, id: item.id, start: locate(e), origin: item, base: history.now, points: [] };
    overlay.current!.setPointerCapture(e.pointerId);
  };

  const drag = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const p = locate(e);
    const [dx, dy] = [p[0] - g.start[0], p[1] - g.start[1]];
    const o = g.origin;
    if (g.type === "move") patch(g.id, (i) => ({ ...i, x: o.x + dx, y: o.y + dy }), "live");
    else if (g.type === "resize") {
      const w = Math.max(6, o.w + dx);
      // Pictures keep their proportions; Shift lets go of them
      patch(g.id, (i) => ({ ...i, w, h: o.kind === "image" && !e.shiftKey ? (w * o.h) / o.w : Math.max(6, o.h + dy) }), "live");
    } else if (g.type === "create") {
      patch(g.id, (i) => ({ ...i, x: Math.min(g.start[0], p[0]), y: Math.min(g.start[1], p[1]), w: Math.abs(dx), h: Math.abs(dy) }), "live");
    } else {
      g.points = o.kind === "draw" ? [...g.points, p] : [g.start, p];
      const box = strokeBox(g.points);
      patch(g.id, (i) => ({ ...i, ...box }), "live");
    }
  };

  const drop = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    gesture.current = null;
    const p = locate(e);
    const moved = Math.hypot(p[0] - g.start[0], p[1] - g.start[1]) >= DRAG_MIN || g.points.length > 3;
    if (g.type === "create" && !moved) {
      const [w, h] = defaultSize(g.origin.kind);
      patch(g.id, (i) => ({ ...i, x: g.start[0], y: g.start[1], w, h }), "live");
    }
    if (g.type === "stroke" && !moved) {
      dispatch({ type: "live", change: () => g.base });
      return;
    }
    if ((g.type === "move" || g.type === "resize") && !moved) return;
    dispatch({ type: "commit", base: g.base });
    // Marking tools stay active for the next stroke; boxes are usually adjusted right away
    if (!["draw", "highlight", "redact", "whiteout"].includes(g.origin.kind)) setTool("select");
    else setSelectedId("");
  };

  const placePicture = async (src: string, share: number) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w = Math.min(page.w * share, img.naturalWidth);
    const h = (w * img.naturalHeight) / img.naturalWidth;
    add(makeItem("image", page.id, DEFAULT_LOOK, { src, w, h, x: (page.w - w) / 2, y: Math.max(0, (page.h - h) / 2) }));
    setTool("select");
  };
  const pickImage = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      const bmp = await toBitmap(picked);
      const s = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bmp.width * s);
      canvas.height = Math.round(bmp.height * s);
      canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      await placePicture(canvas.toDataURL(/jpe?g|hei[cf]/i.test(picked.type || picked.name) ? "image/jpeg" : "image/png", 0.92), 0.5);
    } catch {
      setError(`${picked.name}: this picture could not be read.`);
    }
  };

  const changeLook = (change: Partial<Item>) => {
    if (selected) patch(selected.id, (i) => ({ ...i, ...change }));
    if (selected?.kind === "highlight" || tool === "highlight") return;
    const { color, fill, stroke, size, bold, opacity } = { ...look, ...change };
    setLook({ color, fill, stroke, size, bold, opacity });
  };

  const save = async () => {
    stopTyping();
    setBusy(true);
    setError("");
    try {
      setOutput(await exportEdits({ file, pages, items: items.filter((i) => i.kind !== "text" || i.text.trim()), form, flatten }));
      setSaved({ of: history.now, form });
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setBusy(false);
    }
  };

  const changed = history.past.length > 0 || Object.keys(form).length > 0;
  const close = () => {
    const upToDate = saved?.of === history.now && saved.form === form;
    if (!changed || upToDate || window.confirm("Close without saving your changes?")) onClose();
  };

  const step = (dir: 1 | -1) => setZoom(dir > 0 ? (ZOOMS.find((z) => z > scale + 0.01) ?? 3) : (ZOOMS.findLast((z) => z < scale - 0.01) ?? 0.5));

  return (
    <FullScreen label={`Editing ${file.name}`}>
        <div className="flex items-center gap-2 border-b bg-card px-2 py-1.5">
          <Button size="icon-lg" variant="ghost" aria-label="Close this file" title="Close" onClick={close}><X /></Button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{file.name}</p>
            <p className="hidden truncate text-xs text-muted-foreground sm:block">{setup.hint}{mode === "fill" && !hasForm && " This PDF has no fillable fields."}</p>
          </div>
          <Button onClick={save} disabled={busy} className="h-10 rounded-full px-6 text-base font-semibold">{busy ? <Loader2 className="animate-spin" /> : <Save />} {setup.save}</Button>
        </div>
        <div role="toolbar" aria-label="Editor tools" className="flex shrink-0 items-center gap-1 overflow-x-auto border-b bg-card p-1.5 sm:justify-center">
          {setup.tools.map((t) => {
            const { label, icon: Icon } = TOOLS[t];
            return (
              <Button key={t} size="icon-lg" variant={tool === t ? "default" : "ghost"} aria-pressed={tool === t} aria-label={label} title={label} onClick={() => choose(t)}>
                <Icon />
              </Button>
            );
          })}
          <span className="mx-1 h-6 w-px bg-border" />
          <Button size="icon-lg" variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={history.past.length === 0} onClick={() => dispatch({ type: "undo" })}><Undo2 /></Button>
          <Button size="icon-lg" variant="ghost" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={history.future.length === 0} onClick={() => dispatch({ type: "redo" })}><Redo2 /></Button>
        </div>
        <PropertyBar item={selected} tool={tool} look={look} onChange={changeLook} onDuplicate={() => selected && duplicate(selected)} onDelete={() => selected && remove(selected.id)} />
        <ErrorNote>{error}</ErrorNote>
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <PageStrip doc={doc} pages={pages} current={page.id} editable={setup.pages} onSelect={goTo} onChange={(next) => {
            dispatch({ type: "apply", change: (s) => ({ ...s, pages: next }) });
            if (!next.some((p) => p.id === page.id)) setCurrentId(next[Math.min(pageIndex, next.length - 1)].id);
          }} />
          <div ref={stage} className="min-h-0 min-w-0 flex-1 overflow-auto bg-muted">
            <div className="flex min-h-full w-max min-w-full items-start justify-center p-4">
              <div style={css.outer} className="shrink-0 shadow-lg">
                <div style={{ ...css.inner, position: "relative" }}>
                  <PageCanvas doc={doc} index={page.source} width={page.w * scale} height={page.h * scale} />
                  <div
                    ref={overlay}
                    onPointerDown={beginOnPage}
                    onPointerMove={drag}
                    onPointerUp={drop}
                    onPointerCancel={drop}
                    style={{ position: "absolute", left: 0, top: 0, width: page.w, height: page.h, transformOrigin: "0 0", transform: `scale(${scale})` }}
                    className={`overflow-hidden ${tool === "select" ? "" : "cursor-crosshair touch-none"}`}
                  >
                    {setup.form && hasForm && page.source >= 0 && tool === "select" && (
                      <FormLayer doc={doc} index={page.source} values={form} onChange={(name, value) => setForm((f) => ({ ...f, [name]: value }))} />
                    )}
                    {items.filter((i) => i.page === page.id).map((i) => (
                      <ItemView
                        key={i.id} item={i} zoom={scale} selected={i.id === selectedId} editing={i.id === editingId} active={tool === "select"}
                        onGrab={grab(i)} onEdit={() => i.kind === "text" && startTyping(i.id, history.now)} onText={(text) => patch(i.id, (x) => ({ ...x, text }), "live")}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 border-t bg-card p-1 text-sm">
          <Button size="icon" variant="ghost" aria-label="Previous page" disabled={pageIndex === 0} onClick={() => goTo(pages[pageIndex - 1].id)}><ChevronLeft /></Button>
          <span className="tabular-nums">Page {pageIndex + 1} of {pages.length}</span>
          <Button size="icon" variant="ghost" aria-label="Next page" disabled={pageIndex === pages.length - 1} onClick={() => goTo(pages[pageIndex + 1].id)}><ChevronRight /></Button>
          <span className="mx-2 h-5 w-px bg-border" />
          <Button size="icon" variant="ghost" aria-label="Zoom out" onClick={() => step(-1)}><ZoomOut /></Button>
          <button type="button" className="w-14 tabular-nums" title="Fit the width" onClick={() => setZoom(0)}>{Math.round(scale * 100)}%</button>
          <Button size="icon" variant="ghost" aria-label="Zoom in" onClick={() => step(1)}><ZoomIn /></Button>
          {setup.form && hasForm && (
            <label className="flex items-center gap-2 px-2">
              <input type="checkbox" checked={flatten} onChange={(e) => setFlatten(e.target.checked)} className="size-4 accent-primary" />
              Make form entries permanent
            </label>
          )}
        </div>
      {output && <Modal title="Saved" onClose={() => setOutput(null)}><Results result={{ files: [output] }} onBack={() => setOutput(null)} onReset={onClose} /></Modal>}
      <input ref={imageInput} type="file" accept={IMAGES} hidden aria-label="Choose picture" onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = ""; }} />
      {signing && <SignaturePad onClose={() => setSigning(false)} onDone={(src) => { setSigning(false); void placePicture(src, 0.3); }} />}
    </FullScreen>
  );
}
