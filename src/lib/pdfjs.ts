/**
 * Lazy pdf.js loader shared by every PDF tool.
 *
 * The worker is bundled from node_modules instead of a CDN so the version always
 * matches the library (a mismatch makes pdf.js refuse to load) and the tools keep
 * working offline in the PWA.
 */
export async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
  }
  return pdfjs;
}

const MAX_CANVAS_SIDE = 8000;
const MAX_CANVAS_AREA = 40_000_000;

/** Render one pdf.js page to a canvas with a white backdrop (JPEG has no alpha). */
export async function renderPageToCanvas(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  page: any,
  scale: number
): Promise<HTMLCanvasElement> {
  // Browsers cap canvas size (~16k px side / ~268M px area, far less on phones); stay well under it
  const base = page.getViewport({ scale: 1 });
  const safe = Math.min(scale, MAX_CANVAS_SIDE / Math.max(base.width, base.height), Math.sqrt(MAX_CANVAS_AREA / (base.width * base.height)));
  const viewport = page.getViewport({ scale: safe });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Image encoding failed."))), type, quality);
  });
}
