import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { loadPdfjs, canvasToBlob } from "@/lib/pdfjs";
import type { TextPiece } from "./layout";

export interface PageImage {
  x: number; // points from the left
  y: number; // points from the top
  width: number;
  height: number;
  png: Uint8Array;
  pxWidth: number;
  pxHeight: number;
}

export interface PageContent {
  width: number;
  height: number;
  pieces: TextPiece[];
  images: PageImage[];
}

/** Open with pdf.js and always free the worker afterwards. */
export async function withPdfjs<T>(file: Blob, job: (doc: PDFDocumentProxy) => Promise<T>): Promise<T> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    return await job(await task.promise);
  } finally {
    await task.destroy();
  }
}

interface RawImage {
  width: number;
  height: number;
  data?: Uint8ClampedArray | Uint8Array;
  bitmap?: ImageBitmap;
}

function expandPixels(img: RawImage, data: Uint8ClampedArray | Uint8Array, out: Uint8ClampedArray) {
  const n = img.width * img.height;
  if (data.length >= n * 4) out.set(data.subarray(0, n * 4));
  else if (data.length >= n * 3) {
    for (let i = 0; i < n; i++) {
      out[i * 4] = data[i * 3];
      out[i * 4 + 1] = data[i * 3 + 1];
      out[i * 4 + 2] = data[i * 3 + 2];
      out[i * 4 + 3] = 255;
    }
  } else {
    const stride = (img.width + 7) >> 3; // 1 bit per pixel
    for (let i = 0; i < n; i++) {
      const x = i % img.width;
      const y = (i - x) / img.width;
      out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = data[y * stride + (x >> 3)] & (128 >> (x & 7)) ? 255 : 0;
      out[i * 4 + 3] = 255;
    }
  }
}

async function encodePng(img: RawImage): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d")!;
  if (img.bitmap) ctx.drawImage(img.bitmap, 0, 0);
  else if (img.data) {
    const out = ctx.createImageData(img.width, img.height);
    expandPixels(img, img.data, out.data);
    ctx.putImageData(out, 0, 0);
  }
  return new Uint8Array(await (await canvasToBlob(canvas, "image/png")).arrayBuffer());
}

type M = number[];
const times = (a: M, b: M): M => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
];

const OBJECT_TIMEOUT_MS = 15_000;

async function resolveImage(page: PDFPageProxy, arg: unknown): Promise<RawImage | null> {
  if (typeof arg !== "string") return arg as RawImage;
  const store = arg.startsWith("g_") ? page.commonObjs : page.objs;
  return Promise.race([
    new Promise<RawImage | null>((r) => store.get(arg, r)),
    new Promise<null>((r) => setTimeout(() => r(null), OBJECT_TIMEOUT_MS)),
  ]);
}

async function pageImages(page: PDFPageProxy, viewport: M, minPx: number): Promise<PageImage[]> {
  const { OPS } = await loadPdfjs();
  const ops = await page.getOperatorList();
  const out: PageImage[] = [];
  const stack: M[] = [];
  let ctm = viewport;
  for (let i = 0; i < ops.fnArray.length; i++) {
    const args = ops.argsArray[i];
    switch (ops.fnArray[i]) {
      case OPS.save:
        stack.push(ctm);
        break;
      case OPS.restore:
      case OPS.paintFormXObjectEnd:
        ctm = stack.pop() ?? ctm;
        break;
      case OPS.transform:
        ctm = times(ctm, Array.from(args as M));
        break;
      case OPS.paintFormXObjectBegin:
        stack.push(ctm);
        if (args?.[0]) ctm = times(ctm, Array.from(args[0] as M));
        break;
      case OPS.paintImageXObject:
      case OPS.paintInlineImageXObject: {
        const img = await resolveImage(page, args[0]);
        if (!img || img.width < minPx || img.height < minPx) break;
        // An image fills the unit square of the current matrix
        const xs = [ctm[4], ctm[4] + ctm[0], ctm[4] + ctm[2], ctm[4] + ctm[0] + ctm[2]];
        const ys = [ctm[5], ctm[5] + ctm[1], ctm[5] + ctm[3], ctm[5] + ctm[1] + ctm[3]];
        const x = Math.min(...xs);
        const y = Math.min(...ys);
        out.push({
          x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y,
          png: await encodePng(img), pxWidth: img.width, pxHeight: img.height,
        });
      }
    }
  }
  return out;
}

function fontName(page: PDFPageProxy, id: string): string {
  try {
    return (page.commonObjs.get(id) as { name?: string } | null)?.name ?? "";
  } catch {
    return ""; // font not resolved: treat as regular
  }
}

export interface ExtractOptions {
  images?: boolean;
  minPx?: number;
  indices?: number[];
  onPage?: (done: number, total: number) => void;
}

/** Text pieces (with font style) and pictures of each page, positioned in points from the top-left. */
export async function extractContent(file: Blob, o: ExtractOptions = {}): Promise<PageContent[]> {
  return withPdfjs(file, async (doc) => {
    const pages: PageContent[] = [];
    const wanted = o.indices ?? Array.from({ length: doc.numPages }, (_, i) => i);
    for (const [k, index] of wanted.entries()) {
      const page = await doc.getPage(index + 1);
      const view = page.getViewport({ scale: 1 });
      // The operator list also loads the fonts, whose real names tell bold and italic apart
      await page.getOperatorList();
      const images = o.images === false ? [] : await pageImages(page, view.transform, o.minPx ?? 16);
      const pieces: TextPiece[] = [];
      for (const item of (await page.getTextContent()).items) {
        if (!("str" in item)) continue;
        const t = times(view.transform, item.transform);
        const font = fontName(page, item.fontName);
        pieces.push({
          text: item.str, x: t[4], y: t[5], width: item.width, size: Math.hypot(t[2], t[3]) || 10,
          bold: /bold|black|heavy|semibd/i.test(font), italic: /ital|obliq/i.test(font), eol: item.hasEOL,
        });
      }
      pages.push({ width: view.width, height: view.height, pieces, images });
      page.cleanup();
      o.onPage?.(k + 1, wanted.length);
    }
    return pages;
  });
}

export function requireText(pages: PageContent[]) {
  if (!pages.some((p) => p.pieces.some((t) => t.text.trim()))) {
    throw new Error("No selectable text found. This looks like a scan: run the PDF OCR tool first, then try again.");
  }
}
