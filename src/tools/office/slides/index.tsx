"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, FileDown, FilePlus2, Play, Plus, Trash2, X, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { downloadBlob, loadJson, safeFileName, saveJson } from "../shared/storage";
import { STARTER_DECK, THEMES, blankSlide, bodyLines, newId, type Deck, type Layout, type Slide, type ThemeId } from "./model";

const STORAGE_KEY = "toolverse.office.slides";
const SAVE_DELAY_MS = 500;

/** Renders one slide at any size; text scales with the container width (cqw). */
function SlideView({ slide, theme, className }: { slide: Slide; theme: ThemeId; className?: string }) {
  const t = THEMES[theme];
  const lines = bodyLines(slide.body);
  const centered = slide.layout !== "content";
  return (
    <div
      className={cn("@container relative aspect-video w-full overflow-hidden", className)}
      style={{ background: t.bg, color: t.fg, fontFamily: t.font }}
    >
      <div className={cn("absolute inset-0 flex flex-col p-[6cqw]", centered ? "items-center justify-center text-center" : "justify-start")}>
        <h2 className={cn("font-bold leading-tight", slide.layout === "title" ? "text-[5.6cqw]" : "text-[4.2cqw]")}>
          {slide.title}
        </h2>
        {!centered && <span className="mt-[1.2cqw] block h-[0.5cqw] w-[9cqw]" style={{ background: t.accent }} />}
        <div className={cn("mt-[2.5cqw] space-y-[1cqw]", centered ? "text-[2.6cqw]" : "text-[2.8cqw]")} style={centered ? { color: t.accent } : undefined}>
          {lines.map((l, i) => (
            <p key={i} className={cn(l.bullet && "relative pl-[3cqw]")}>
              {l.bullet && <span className="absolute left-0" style={{ color: t.accent }}>•</span>}
              {l.text}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

function Presenter({ deck, start, onClose }: { deck: Deck; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const box = useRef<HTMLDivElement>(null);
  const last = deck.slides.length - 1;

  useEffect(() => {
    box.current?.requestFullscreen?.().catch(() => { /* fullscreen refused: overlay still works */ });
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) setI((n) => Math.min(last, n + 1));
      else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) setI((n) => Math.max(0, n - 1));
      else if (e.key === "Escape") onClose();
    };
    const onFs = () => { if (!document.fullscreenElement) onClose(); };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, [last, onClose]);

  return (
    <div ref={box} role="dialog" aria-label="Presentation" className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <div className="w-full max-w-[177.78vh]" onClick={() => setI((n) => Math.min(last, n + 1))}>
        <SlideView slide={deck.slides[i]} theme={deck.theme} />
      </div>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-sm text-white">
        <button type="button" aria-label="Previous slide" onClick={() => setI((n) => Math.max(0, n - 1))}><ChevronLeft className="size-5" /></button>
        <span>{i + 1} / {deck.slides.length}</span>
        <button type="button" aria-label="Next slide" onClick={() => setI((n) => Math.min(last, n + 1))}><ChevronRight className="size-5" /></button>
        <button type="button" aria-label="Exit presentation" onClick={onClose}><X className="size-5" /></button>
      </div>
    </div>
  );
}

export function SlidesEditor() {
  const [deck, setDeck] = useState<Deck>(() => loadJson<Deck>(STORAGE_KEY, STARTER_DECK));
  const [current, setCurrent] = useState(0);
  const [presenting, setPresenting] = useState(false);
  const [status, setStatus] = useState("Saved on this device");
  const [busy, setBusy] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setStatus(saveJson(STORAGE_KEY, deck) ? "Saved on this device" : "Not saved: browser storage is full. Export a copy.");
    }, SAVE_DELAY_MS);
  }, [deck]);

  const idx = Math.min(current, deck.slides.length - 1);
  const slide = deck.slides[idx];

  const updateSlide = (patch: Partial<Slide>) =>
    setDeck((d) => ({ ...d, slides: d.slides.map((s, n) => (n === idx ? { ...s, ...patch } : s)) }));

  const insertAt = (at: number, s: Slide) => {
    setDeck((d) => ({ ...d, slides: [...d.slides.slice(0, at), s, ...d.slides.slice(at)] }));
    setCurrent(at);
  };

  const move = (dir: -1 | 1) => {
    const to = idx + dir;
    if (to < 0 || to >= deck.slides.length) return;
    setDeck((d) => {
      const slides = [...d.slides];
      [slides[idx], slides[to]] = [slides[to], slides[idx]];
      return { ...d, slides };
    });
    setCurrent(to);
  };

  const remove = () => {
    if (deck.slides.length === 1) return;
    setDeck((d) => ({ ...d, slides: d.slides.filter((_, n) => n !== idx) }));
    setCurrent(Math.max(0, idx - 1));
  };

  const exportPptx = async () => {
    setBusy(true);
    try {
      const { deckToPptx } = await import("./pptx-export");
      downloadBlob(await deckToPptx(deck), `${safeFileName(deck.title, "presentation")}.pptx`);
    } catch {
      setStatus("PowerPoint export failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const closePresenter = useCallback(() => setPresenting(false), []);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <input
          value={deck.title}
          onChange={(e) => setDeck((d) => ({ ...d, title: e.target.value }))}
          aria-label="Presentation title"
          className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none"
        />
        <label className="flex items-center gap-1 text-sm">
          <span className="text-muted-foreground">Theme</span>
          <select
            value={deck.theme}
            onChange={(e) => setDeck((d) => ({ ...d, theme: e.target.value as ThemeId }))}
            className="rounded-md border border-border bg-background px-2 py-1"
          >
            {Object.entries(THEMES).map(([id, t]) => <option key={id} value={id}>{t.label}</option>)}
          </select>
        </label>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (!window.confirm("Start a new presentation? The current one will be replaced (export it first to keep a copy).")) return;
            setDeck({ ...STARTER_DECK, slides: [blankSlide("title")] });
            setCurrent(0);
          }}
        >
          <FilePlus2 /> New
        </Button>
        <Button variant="outline" size="sm" onClick={exportPptx} disabled={busy}><FileDown /> .pptx</Button>
        <Button size="sm" onClick={() => setPresenting(true)}><Play /> Present</Button>
      </div>

      <div className="grid gap-0 md:grid-cols-[180px_1fr]">
        <ol aria-label="Slides" className="flex gap-2 overflow-x-auto border-b border-border p-2 md:max-h-[70vh] md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
          {deck.slides.map((s, n) => (
            <li key={s.id} className="w-36 shrink-0 md:w-auto">
              <button
                type="button"
                onClick={() => setCurrent(n)}
                aria-current={n === idx}
                aria-label={`Slide ${n + 1}: ${s.title}`}
                className={cn("flex w-full gap-1.5 rounded-md p-1 text-left text-xs text-muted-foreground", n === idx && "bg-muted ring-1 ring-border")}
              >
                <span className="w-4 tabular-nums">{n + 1}</span>
                <SlideView slide={s} theme={deck.theme} className="pointer-events-none rounded-sm ring-1 ring-border" />
              </button>
            </li>
          ))}
          <li className="w-36 shrink-0 md:w-auto">
            <Button variant="outline" size="sm" className="w-full" onClick={() => insertAt(idx + 1, blankSlide())}><Plus /> Slide</Button>
          </li>
        </ol>

        <div className="space-y-3 p-3 sm:p-4">
          <SlideView slide={slide} theme={deck.theme} className="rounded-md shadow-sm ring-1 ring-border" />
          <div className="flex flex-wrap items-center gap-1">
            <select
              aria-label="Slide layout"
              value={slide.layout}
              onChange={(e) => updateSlide({ layout: e.target.value as Layout })}
              className="h-8 rounded-md border border-border bg-background px-2 text-sm"
            >
              <option value="title">Title slide</option>
              <option value="content">Title and content</option>
              <option value="section">Section header</option>
            </select>
            <Button variant="ghost" size="icon-sm" aria-label="Move slide up" onClick={() => move(-1)}><ArrowUp /></Button>
            <Button variant="ghost" size="icon-sm" aria-label="Move slide down" onClick={() => move(1)}><ArrowDown /></Button>
            <Button variant="ghost" size="icon-sm" aria-label="Duplicate slide" onClick={() => insertAt(idx + 1, { ...slide, id: newId() })}><Copy /></Button>
            <Button variant="ghost" size="icon-sm" aria-label="Delete slide" onClick={remove} disabled={deck.slides.length === 1}><Trash2 /></Button>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block text-muted-foreground">Title</span>
            <input
              value={slide.title}
              onChange={(e) => updateSlide({ title: e.target.value })}
              className="w-full rounded-md border border-border bg-background px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-muted-foreground">Text (start a line with “- ” for a bullet)</span>
            <textarea
              value={slide.body}
              onChange={(e) => updateSlide({ body: e.target.value })}
              rows={5}
              className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-muted-foreground">Speaker notes (exported to .pptx)</span>
            <textarea
              value={slide.notes}
              onChange={(e) => updateSlide({ notes: e.target.value })}
              rows={2}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
        </div>
      </div>
      <div className="border-t border-border px-3 py-1.5 text-xs text-muted-foreground" aria-live="polite">
        {status} · {deck.slides.length} slides
      </div>
      {presenting && <Presenter deck={deck} start={idx} onClose={closePresenter} />}
    </div>
  );
}
