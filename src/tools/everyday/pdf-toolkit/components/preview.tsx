"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FileText, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadPdfjs, renderPageToCanvas } from "@/lib/pdfjs";
import { toBitmap, toBrowserImages } from "../lib/images";
import { PageCanvas, usePageSizes, usePdfDocument } from "./pdf-view";

const THUMB_PIXELS = 320;
const isPdf = (f: File) => f.type.startsWith("application/pdf") || /\.pdf$/i.test(f.name);
const isImage = (f: File) => f.type.startsWith("image/") || /\.(hei[cf]|tiff?|svg)$/i.test(f.name);
const isText = (f: File) => f.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(f.name);
export const canPreview = (f: File) => isPdf(f) || isImage(f) || isText(f);

async function drawThumb(file: File): Promise<string> {
  if (isPdf(file)) {
    const task = (await loadPdfjs()).getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    try {
      const page = await (await task.promise).getPage(1);
      const { width, height } = page.getViewport({ scale: 1 });
      return (await renderPageToCanvas(page, THUMB_PIXELS / Math.max(width, height))).toDataURL("image/jpeg", 0.85);
    } finally {
      await task.destroy();
    }
  }
  const bmp = await toBitmap(file);
  const s = Math.min(1, THUMB_PIXELS / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * s));
  canvas.height = Math.max(1, Math.round(bmp.height * s));
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL();
}

// One at a time: opening fifty PDFs at once would freeze a phone
let queue: Promise<unknown> = Promise.resolve();

/** First page or picture of a file; a file icon when it cannot be drawn (locked, or not a visual format). */
export function FileThumb({ file }: { file: File }) {
  const [src, setSrc] = useState("");
  const [done, setDone] = useState(false);
  const visual = isPdf(file) || isImage(file);
  useEffect(() => {
    if (!visual) return;
    let alive = true;
    queue = queue
      .then(() => (alive ? drawThumb(file) : ""))
      .then((url) => alive && setSrc(url))
      .catch(() => {}) // the icon below stays
      .then(() => alive && setDone(true));
    return () => {
      alive = false;
    };
  }, [file, visual]);
  // eslint-disable-next-line @next/next/no-img-element -- a local data URL, nothing to optimize
  if (src) return <img src={src} alt="" draggable={false} className="max-h-full max-w-full rounded-[2px] bg-white shadow-md ring-1 ring-black/10" />;
  if (visual && !done) return <Loader2 className="size-6 animate-spin text-muted-foreground" />;
  return (
    <span className="flex flex-col items-center gap-1 text-muted-foreground">
      <FileText className="size-12" strokeWidth={1.2} />
      <span className="text-xs font-semibold uppercase">{/\.([^.]+)$/.exec(file.name)?.[1]}</span>
    </span>
  );
}

function PdfPages({ file }: { file: File }) {
  const { doc, error } = usePdfDocument(file);
  const sizes = usePageSizes(doc);
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => setRoom(box.current?.clientWidth ?? 0), []);
  const width = Math.min(800, room - 8);
  return (
    <div ref={box} className="flex flex-col items-center gap-4">
      {error ? <p className="py-16 text-muted-foreground">{error}</p> : sizes.length === 0 && <Loader2 className="my-16 size-6 animate-spin" />}
      {room > 0 && sizes.map((s, i) => <div key={i} className="shadow-lg"><PageCanvas doc={doc} index={i} width={width} height={(width * s.h) / s.w} /></div>)}
    </div>
  );
}

function TextOf({ file }: { file: File }) {
  const [text, setText] = useState("");
  useEffect(() => void file.text().then(setText), [file]);
  return <pre className="mx-auto max-w-3xl rounded bg-background p-4 font-sans text-sm whitespace-pre-wrap">{text}</pre>;
}

function Picture({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let alive = true;
    let made = "";
    void toBrowserImages(file).then(([img]) => {
      if (alive) setUrl((made = URL.createObjectURL(img)));
    }).catch(() => {}); // unreadable picture: the preview stays empty, the tool itself reports the error
    return () => {
      alive = false;
      URL.revokeObjectURL(made);
    };
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimize
  return url ? <img src={url} alt={file.name} className="mx-auto max-w-full" /> : null;
}

/** Covers the whole window, above the site header. Rendered into <body> so no parent can clip it. */
export function FullScreen({ label, children }: { label: string; children: ReactNode }) {
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);
  return createPortal(<div role="region" aria-label={label} className="fixed inset-0 z-[90] flex flex-col bg-background text-foreground">{children}</div>, document.body);
}

export function Preview({ file, onClose }: { file: File; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Preview of ${file.name}`} className="fixed inset-0 z-[110] flex flex-col bg-background text-foreground">
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <p className="min-w-0 flex-1 truncate font-medium">{file.name}</p>
        <Button size="icon-lg" variant="ghost" onClick={onClose} aria-label="Close preview" autoFocus><X /></Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-muted p-4">
        {isPdf(file) ? <PdfPages file={file} /> : isImage(file) ? <Picture file={file} /> : <TextOf file={file} />}
      </div>
    </div>,
    document.body,
  );
}
