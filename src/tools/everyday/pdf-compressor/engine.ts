import { PDFDocument } from "pdf-lib";
import { loadPdfjs, renderPageToCanvas, canvasToBlob } from "@/lib/pdfjs";

export interface PDFFile {
  id: string;
  file: File;
  originalSizeKb: number;
}

/**
 * low    = lossless: rebuild the file structure only, text stays selectable
 * medium = pages re-rendered at 150 DPI
 * high   = pages re-rendered at 96 DPI (smallest, for upload portals)
 */
export type CompressionLevel = "low" | "medium" | "high";

export interface PDFRequirement {
  maxKB?: number;
  compressionLevel?: CompressionLevel;
  grayscale?: boolean;
}

export type CompressionMethod = "lossless" | "raster" | "original";

export interface PDFProcessResult {
  id: string;
  blob?: Blob;
  sizeKb?: number;
  downloadName?: string;
  error?: string;
  valid?: boolean;
  method?: CompressionMethod;
  note?: string;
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

const toKb = (bytes: number) => Math.round(bytes / 1024);

const pdfBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: "application/pdf" });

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

function describeError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (/encrypt|password/i.test(msg)) {
    return "This PDF is password-protected. Remove the password first, then compress it.";
  }
  if (/invalid pdf|failed to parse|no pdf header/i.test(msg)) {
    return "This file is not a valid PDF or is damaged.";
  }
  return msg || "Failed to process PDF.";
}

export const processPDF = async (
  pdfFile: PDFFile,
  req: PDFRequirement,
  onProgress?: (label: string) => void
): Promise<PDFProcessResult> => {
  const baseName = pdfFile.file.name.replace(/\.[^/.]+$/, "");
  const downloadName = `compressed_${baseName}.pdf`;
  const original: Blob = pdfFile.file;
  const targetBytes = req.maxKB ? req.maxKB * 1024 : undefined;

  const finish = (blob: Blob, method: CompressionMethod, note?: string): PDFProcessResult => ({
    id: pdfFile.id,
    blob,
    sizeKb: toKb(blob.size),
    downloadName,
    valid: targetBytes ? blob.size <= targetBytes : true,
    method,
    note,
  });

  try {
    const bytes = await pdfFile.file.arrayBuffer();

    onProgress?.("Optimizing structure");
    const lossless = await losslessPass(bytes);
    const bestLossless = lossless.size < original.size ? lossless : original;
    const bestLosslessMethod: CompressionMethod = lossless.size < original.size ? "lossless" : "original";

    // Lossless already meets the target, or the user asked to keep text selectable
    if (targetBytes && bestLossless.size <= targetBytes && !req.grayscale) {
      return finish(bestLossless, bestLosslessMethod, "Text stays selectable.");
    }
    if (!targetBytes && (req.compressionLevel ?? "medium") === "low" && !req.grayscale) {
      return finish(
        bestLossless,
        bestLosslessMethod,
        bestLosslessMethod === "original"
          ? "Already optimized: no lossless savings possible. Try Medium or High."
          : "Text stays selectable."
      );
    }

    const steps = targetBytes
      ? TARGET_LADDER
      : [LEVEL_STEPS[req.compressionLevel === "high" ? "high" : "medium"]];

    let smallest: Blob = bestLossless;
    for (const step of steps) {
      const raster = await rasterPass(bytes, step, Boolean(req.grayscale), (n, total) =>
        onProgress?.(`Rendering page ${n}/${total} at ${step.dpi} DPI`)
      );
      if (raster.size < smallest.size) smallest = raster;
      if (!targetBytes || raster.size <= targetBytes) break;
    }

    if (smallest === bestLossless) {
      return finish(
        bestLossless,
        bestLosslessMethod,
        "Re-rendering would make this file bigger, so the text-preserving version was kept."
      );
    }
    const fits = !targetBytes || smallest.size <= targetBytes;
    return finish(
      smallest,
      "raster",
      fits
        ? "Pages were flattened to images; text is no longer selectable."
        : `Could not reach ${req.maxKB} KB even at the lowest readable quality. This is the smallest version.`
    );
  } catch (error: unknown) {
    console.error("PDF Processing Error:", error);
    return { id: pdfFile.id, error: describeError(error) };
  }
};
