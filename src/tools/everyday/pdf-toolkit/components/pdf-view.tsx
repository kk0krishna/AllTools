"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadPdfjs } from "@/lib/pdfjs";
import { friendlyPdfError } from "../engine";

interface OpenPdf {
  file: File | null;
  doc: PDFDocumentProxy | null;
  error: string;
}

/** Keep a PDF open for viewing while the component is mounted. */
export function usePdfDocument(file: File | null): OpenPdf {
  const [state, setState] = useState<OpenPdf>({ file: null, doc: null, error: "" });
  useEffect(() => {
    if (!file) return;
    let alive = true;
    let close = () => {};
    void (async () => {
      try {
        const pdfjs = await loadPdfjs();
        const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
        close = () => void task.destroy();
        const doc = await task.promise;
        if (alive) setState({ file, doc, error: "" });
        else close();
      } catch (e) {
        if (alive) setState({ file, doc: null, error: friendlyPdfError(e) });
      }
    })();
    return () => {
      alive = false;
      close();
    };
  }, [file]);
  return state.file === file ? state : { file, doc: null, error: "" };
}

/** Displayed size of every page, in points. Empty until known. */
export function usePageSizes(doc: PDFDocumentProxy | null): { w: number; h: number }[] {
  const [state, setState] = useState<{ doc: PDFDocumentProxy | null; sizes: { w: number; h: number }[] }>({ doc: null, sizes: [] });
  useEffect(() => {
    if (!doc) return;
    let alive = true;
    void (async () => {
      const sizes: { w: number; h: number }[] = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const { width, height } = (await doc.getPage(n)).getViewport({ scale: 1 });
        sizes.push({ w: width, h: height });
      }
      if (alive) setState({ doc, sizes });
    })().catch(() => {}); // the document was closed meanwhile
    return () => {
      alive = false;
    };
  }, [doc]);
  return state.doc === doc ? state.sizes : [];
}

const MAX_PIXEL_RATIO = 2;

/** Draws one page when it scrolls into view. `index` -1 is an empty page. */
export function PageCanvas({ doc, index, width, height }: { doc: PDFDocumentProxy | null; index: number; width: number; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !doc || index < 0) return;
    let cancel = () => {};
    let alive = true;
    const paint = async () => {
      const page = await doc.getPage(index + 1);
      if (!alive) return;
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: (width / base.width) * Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1) });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const task = page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport });
      cancel = () => task.cancel();
      await task.promise;
    };
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      paint().catch(() => {}); // cancelled, or the document was closed meanwhile
    }, { rootMargin: "300px" });
    observer.observe(canvas);
    return () => {
      alive = false;
      observer.disconnect();
      cancel();
    };
  }, [doc, index, width]);
  // Without the key, a canvas reused for a blank page would keep the old drawing
  return <canvas key={index < 0 ? "blank" : "page"} ref={ref} style={{ width, height }} className="block bg-white" aria-hidden />;
}
