import { PDFDocument } from "pdf-lib";
import { loadPdfjs, renderPageToCanvas, canvasToBlob } from "@/lib/pdfjs";
import { baseName, pdfBlob, type OutputFile } from "../engine";

/**
 * low    = lossless: rebuild the file structure only, text stays selectable
 * medium = pages re-rendered at 150 DPI
 * high   = pages re-rendered at 96 DPI (smallest, for upload portals)
 */
export type CompressionLevel = "low" | "medium" | "high";

export interface CompressOptions {
  level: CompressionLevel;
  maxKB?: number;
  grayscale: boolean;
}

interface RasterStep {
  dpi: number;
  quality: number;
}

const LEVEL_STEPS: Record<Exclude<CompressionLevel, "low">, RasterStep> = {
  medium: { dpi: 150, quality: 0.72 },
  high: { dpi: 96, quality: 0.5 },
};

// Tried in order until the output fits the KB target; ends at "barely readable".
const TARGET_LADDER: RasterStep[] = [
  { dpi: 150, quality: 0.75 },
  { dpi: 130, quality: 0.65 },
  { dpi: 110, quality: 0.55 },
  { dpi: 96, quality: 0.45 },
  { dpi: 82, quality: 0.38 },
  { dpi: 72, quality: 0.3 },
  { dpi: 60, quality: 0.25 },
  { dpi: 50, quality: 0.2 },
];

/** Structural (lossless) pass: drops unused objects and packs object streams. */
async function losslessPass(bytes: ArrayBuffer): Promise<Blob> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const out = await doc.save({ useObjectStreams: true, addDefaultPage: false });
  return pdfBlob(out);
}

function toGrayscale(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = y;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Re-render every page as a JPEG, keeping each page's original physical size. */
async function rasterPass(
  bytes: ArrayBuffer,
  step: RasterStep,
  grayscale: boolean,
  onPage?: (page: number, total: number) => void
): Promise<Blob> {
  const pdfjs = await loadPdfjs();
  // pdf.js transfers the buffer to its worker, so hand it a copy
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) });
  const src = await task.promise;
  const out = await PDFDocument.create();
  try {
    for (let n = 1; n <= src.numPages; n++) {
      const page = await src.getPage(n);
      const { width, height } = page.getViewport({ scale: 1 }); // PDF points
      let canvas = await renderPageToCanvas(page, step.dpi / 72);
      if (grayscale) canvas = toGrayscale(canvas);
      const jpg = await canvasToBlob(canvas, "image/jpeg", step.quality);
      canvas.width = canvas.height = 0; // release the bitmap early on big documents
      page.cleanup();

      const embedded = await out.embedJpg(await jpg.arrayBuffer());
      out.addPage([width, height]).drawImage(embedded, { x: 0, y: 0, width, height });
      onPage?.(n, src.numPages);
    }
  } finally {
    await task.destroy();
  }
  return pdfBlob(await out.save({ useObjectStreams: true }));
}

const sizeOf = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Make a PDF smaller. The note says what was saved and what it cost. */
export async function compressPdf(file: File, { level, maxKB, grayscale }: CompressOptions, onProgress: (label: string) => void): Promise<{ file: OutputFile; note: string }> {
  const target = maxKB ? maxKB * 1024 : undefined;
  const finish = (blob: Blob, note: string) => {
    const saved = Math.round((1 - blob.size / file.size) * 100);
    return {
      file: { name: `${baseName(file.name)}_compressed.pdf`, blob },
      note: `${file.name}: ${sizeOf(file.size)} → ${sizeOf(blob.size)}${saved > 0 ? ` (${saved}% smaller)` : ""}. ${note}`,
    };
  };
  const bytes = await file.arrayBuffer();

  onProgress("Optimizing structure");
  const rebuilt = await losslessPass(bytes);
  const lossless: Blob = rebuilt.size < file.size ? rebuilt : new Blob([bytes], { type: "application/pdf" });
  // Already small enough, or the user asked to keep text selectable
  if (!grayscale && target && lossless.size <= target) return finish(lossless, "Text stays selectable.");
  if (!grayscale && !target && level === "low") {
    return finish(lossless, rebuilt.size < file.size ? "Text stays selectable." : "It is already optimized; choose Balanced or Smallest to save more.");
  }

  const steps = target ? TARGET_LADDER : [LEVEL_STEPS[level === "high" ? "high" : "medium"]];
  let smallest: Blob | null = null;
  for (const step of steps) {
    const raster = await rasterPass(bytes, step, grayscale, (n, total) => onProgress(`Page ${n} of ${total} at ${step.dpi} DPI`));
    if (!smallest || raster.size < smallest.size) smallest = raster;
    if (!target || raster.size <= target) break;
  }
  // Grayscale was asked for, so the colour original is no substitute for it
  if (!smallest || (!grayscale && smallest.size >= lossless.size)) {
    const missed = target && lossless.size > target ? ` ${maxKB} KB could not be reached.` : "";
    return finish(lossless, `Turning pages into pictures would make it bigger, so the text was kept.${missed}`);
  }
  if (target && smallest.size > target) return finish(smallest, `${maxKB} KB could not be reached; this is the smallest readable version.`);
  return finish(smallest, "Pages are now pictures, so text can no longer be selected.");
}
