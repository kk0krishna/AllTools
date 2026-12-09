import { PDFDocument, PDFName, StandardFonts, degrees, rgb } from "pdf-lib";
import { loadPdfjs, renderPageToCanvas, canvasToBlob } from "@/lib/pdfjs";
import { toBrowserImages } from "./lib/images";
import { drawUpright, embedUpright, fitUpright, makeLabel, visualSize } from "./lib/page-space";

export interface OutputFile {
  name: string;
  blob: Blob;
}

export const baseName = (name: string) => name.replace(/\.[^/.]+$/, "");
export const pdfBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: "application/pdf" });

export function friendlyPdfError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (/is encrypted|no password given/i.test(msg)) return "This PDF is password-protected. Use the Unlock PDF tool first.";
  if (/failed to parse|no pdf header|invalid pdf/i.test(msg)) return "This file is not a valid PDF or is damaged.";
  return msg || "Something went wrong while processing the PDF.";
}

export async function loadPdf(file: File): Promise<PDFDocument> {
  return PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
}

export async function getPageCount(file: File): Promise<number> {
  return (await loadPdf(file)).getPageCount();
}

async function copyPages(src: PDFDocument, indices: number[]): Promise<Blob> {
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, indices);
  pages.forEach((p) => out.addPage(p));
  return pdfBlob(await out.save({ useObjectStreams: true }));
}

export async function mergePdfs(files: File[], evenOut = false): Promise<OutputFile> {
  if (files.length < 2) throw new Error("Add at least two PDFs to merge.");
  const out = await PDFDocument.create();
  for (const file of files) {
    let src: PDFDocument;
    try {
      src = await loadPdf(file);
    } catch (e) {
      throw new Error(`${file.name}: ${friendlyPdfError(e)}`);
    }
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
    if (evenOut && pages.length % 2) out.addPage([pages[0].getWidth(), pages[0].getHeight()]);
  }
  return { name: "merged.pdf", blob: pdfBlob(await out.save({ useObjectStreams: true })) };
}

/** Keep only the listed pages, in the listed order (also used to reorder). */
export async function extractPages(file: File, indices: number[]): Promise<OutputFile> {
  const src = await loadPdf(file);
  return { name: `${baseName(file.name)}_pages.pdf`, blob: await copyPages(src, indices) };
}

export async function deletePages(file: File, indices: number[]): Promise<OutputFile> {
  const src = await loadPdf(file);
  const drop = new Set(indices);
  const keep = src.getPageIndices().filter((i) => !drop.has(i));
  if (keep.length === 0) throw new Error("That would delete every page. Leave at least one.");
  return { name: `${baseName(file.name)}_trimmed.pdf`, blob: await copyPages(src, keep) };
}

export async function splitEveryPage(file: File): Promise<OutputFile[]> {
  const src = await loadPdf(file);
  const out: OutputFile[] = [];
  const width = String(src.getPageCount()).length;
  for (const i of src.getPageIndices()) {
    out.push({
      name: `${baseName(file.name)}_page_${String(i + 1).padStart(width, "0")}.pdf`,
      blob: await copyPages(src, [i]),
    });
  }
  return out;
}

export async function rotatePages(file: File, angle: 90 | 180 | 270, indices?: number[]): Promise<OutputFile> {
  const doc = await loadPdf(file);
  const targets = new Set(indices ?? doc.getPageIndices());
  doc.getPages().forEach((page, i) => {
    if (!targets.has(i)) return;
    page.setRotation(degrees((page.getRotation().angle + angle) % 360));
  });
  return { name: `${baseName(file.name)}_rotated.pdf`, blob: pdfBlob(await doc.save({ useObjectStreams: true })) };
}

export type NumberPosition = "bottom-center" | "bottom-right" | "top-right";

export async function addPageNumbers(
  file: File,
  position: NumberPosition,
  startAt: number,
  format: "n" | "n-of-total"
): Promise<OutputFile> {
  const doc = await loadPdf(file);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const total = doc.getPageCount();
  const size = 10;
  const margin = 24;
  doc.getPages().forEach((page, i) => {
    const n = startAt + i;
    const label = format === "n-of-total" ? `${n} / ${startAt + total - 1}` : String(n);
    const textWidth = font.widthOfTextAtSize(label, size);
    drawUpright(page, (width, height) => {
      const x = position === "bottom-center" ? (width - textWidth) / 2 : width - margin - textWidth;
      const y = position === "top-right" ? height - margin : margin - size / 2;
      page.drawText(label, { x, y, size, font, color: rgb(0.25, 0.25, 0.25) });
    });
  });
  return { name: `${baseName(file.name)}_numbered.pdf`, blob: pdfBlob(await doc.save({ useObjectStreams: true })) };
}

export async function addWatermark(file: File, text: string, opacity: number): Promise<OutputFile> {
  const label = text.trim();
  if (!label) throw new Error("Enter the watermark text.");
  const doc = await loadPdf(file);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const BASE = 48;
  const gray = rgb(0.6, 0.6, 0.6);
  const unit = (await makeLabel(doc, font, label, BASE, gray, true)).width / BASE;
  for (const page of doc.getPages()) {
    // Size the text so the diagonal fits the page
    const { width: w, height: h } = visualSize(page);
    const size = Math.min(96, (Math.hypot(w, h) * 0.7) / Math.max(1, unit));
    const mark = await makeLabel(doc, font, label, size, gray, true);
    drawUpright(page, (width, height) => {
      const angle = Math.atan2(height, width);
      mark.draw(
        page,
        width / 2 - (Math.cos(angle) * mark.width) / 2 + (Math.sin(angle) * size) / 3,
        height / 2 - (Math.sin(angle) * mark.width) / 2 - (Math.cos(angle) * size) / 3,
        Math.min(1, Math.max(0.05, opacity)),
        (angle * 180) / Math.PI
      );
    });
  }
  return { name: `${baseName(file.name)}_watermarked.pdf`, blob: pdfBlob(await doc.save({ useObjectStreams: true })) };
}

export type ImagePageSize = "fit" | "a4" | "letter";
const PAGE_SIZES: Record<Exclude<ImagePageSize, "fit">, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

/** Decode any browser-supported image into JPEG/PNG bytes pdf-lib can embed. */
async function imageBytes(file: File): Promise<{ bytes: ArrayBuffer; kind: "jpg" | "png" }> {
  // PNG has no EXIF rotation, so it can pass through untouched. JPEGs are re-decoded so phone photos aren't sideways.
  if (file.type === "image/png") return { bytes: await file.arrayBuffer(), kind: "png" };
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  return { bytes: await blob.arrayBuffer(), kind: "jpg" };
}

export async function imagesToPdf(files: File[], pageSize: ImagePageSize, margin: number): Promise<OutputFile> {
  if (files.length === 0) throw new Error("Add at least one image.");
  const doc = await PDFDocument.create();
  const pictures: File[] = [];
  for (const file of files) {
    try {
      pictures.push(...(await toBrowserImages(file)));
    } catch {
      throw new Error(`${file.name}: this image format could not be read.`);
    }
  }
  for (const file of pictures) {
    let img;
    try {
      const { bytes, kind } = await imageBytes(file);
      img = kind === "jpg" ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
    } catch {
      throw new Error(`${file.name}: this image format could not be read.`);
    }
    if (pageSize === "fit") {
      doc.addPage([img.width + margin * 2, img.height + margin * 2]).drawImage(img, {
        x: margin,
        y: margin,
        width: img.width,
        height: img.height,
      });
      continue;
    }
    let [pw, ph] = PAGE_SIZES[pageSize];
    if (img.width > img.height) [pw, ph] = [ph, pw]; // landscape photo → landscape page
    const scale = Math.min((pw - margin * 2) / img.width, (ph - margin * 2) / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    doc.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  }
  const name = files.length === 1 ? `${baseName(files[0].name)}.pdf` : "images.pdf";
  return { name, blob: pdfBlob(await doc.save({ useObjectStreams: true })) };
}

export async function pdfToImages(
  file: File,
  format: "image/jpeg" | "image/png",
  dpi: number,
  indices?: number[],
  onPage?: (done: number, total: number) => void
): Promise<OutputFile[]> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const ext = format === "image/png" ? "png" : "jpg";
  const out: OutputFile[] = [];
  try {
    const src = await task.promise;
    const pages = indices ?? Array.from({ length: src.numPages }, (_, i) => i);
    const width = String(src.numPages).length;
    for (const [k, i] of pages.entries()) {
      const page = await src.getPage(i + 1);
      const canvas = await renderPageToCanvas(page, dpi / 72);
      out.push({
        name: `${baseName(file.name)}_page_${String(i + 1).padStart(width, "0")}.${ext}`,
        blob: await canvasToBlob(canvas, format, 0.92),
      });
      canvas.width = canvas.height = 0;
      page.cleanup();
      onPage?.(k + 1, pages.length);
    }
  } finally {
    await task.destroy();
  }
  return out;
}

// ---------------------------------------------------------------------------
// Additional tools
// ---------------------------------------------------------------------------

/** Plain text of every page (pdf.js text layer). Scanned PDFs have no text layer. */
export async function pdfToText(file: File): Promise<OutputFile> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const src = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= src.numPages; n++) {
      const page = await src.getPage(n);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        text += item.str + (item.hasEOL ? "\n" : "");
      }
      pages.push(`--- Page ${n} ---\n${text.replace(/[ \t]+\n/g, "\n").trim()}`);
      page.cleanup();
    }
    const body = pages.join("\n\n");
    if (!body.replace(/--- Page \d+ ---/g, "").trim()) {
      throw new Error("No selectable text found. This looks like a scanned PDF (images only).");
    }
    return { name: `${baseName(file.name)}.txt`, blob: new Blob([body], { type: "text/plain;charset=utf-8" }) };
  } finally {
    await task.destroy();
  }
}

/** "1-3; 4-6; 7-" → one PDF per group. Groups are separated by semicolons or new lines. */
export async function splitByRanges(file: File, spec: string, parse: (s: string, n: number) => number[]): Promise<OutputFile[]> {
  const src = await loadPdf(file);
  const groups = spec.split(/[;\n]+/).map((g) => g.trim()).filter(Boolean);
  if (groups.length === 0) throw new Error("Enter at least one group, e.g. 1-3; 4-6.");
  const out: OutputFile[] = [];
  for (const [i, g] of groups.entries()) {
    out.push({
      name: `${baseName(file.name)}_part${i + 1}_${g.replace(/[^0-9,-]+/g, "").replace(/,/g, "_")}.pdf`,
      blob: await copyPages(src, parse(g, src.getPageCount())),
    });
  }
  return out;
}

/** Insert a blank page (same size as its neighbour) after each listed page; 0 = before page 1. */
export async function insertBlankPages(file: File, afterPages: number[]): Promise<OutputFile> {
  const doc = await loadPdf(file);
  const total = doc.getPageCount();
  // Insert from the back so earlier indices stay valid
  for (const after of [...new Set(afterPages)].sort((a, b) => b - a)) {
    if (after < 0 || after > total) throw new Error(`Page ${after} does not exist.`);
    const ref = doc.getPage(Math.max(0, after - 1));
    doc.insertPage(after, [ref.getWidth(), ref.getHeight()]);
  }
  return { name: `${baseName(file.name)}_with_blanks.pdf`, blob: pdfBlob(await doc.save({ useObjectStreams: true })) };
}

/** Trim the same margin (in mm) from every side of the chosen pages via the CropBox. */
export async function cropMargins(file: File, marginMm: number, indices?: number[]): Promise<OutputFile> {
  const m = (marginMm * 72) / 25.4;
  const doc = await loadPdf(file);
  const targets = new Set(indices ?? doc.getPageIndices());
  doc.getPages().forEach((page, i) => {
    if (!targets.has(i)) return;
    const box = page.getCropBox();
    if (box.width <= 2 * m + 36 || box.height <= 2 * m + 36) {
      throw new Error(`A ${marginMm} mm margin is too large for page ${i + 1}.`);
    }
    page.setCropBox(box.x + m, box.y + m, box.width - 2 * m, box.height - 2 * m);
  });
  return { name: `${baseName(file.name)}_cropped.pdf`, blob: pdfBlob(await doc.save({ useObjectStreams: true })) };
}

const SHEET_GRID = { 2: [2, 1], 4: [2, 2], 6: [3, 2], 8: [4, 2], 9: [3, 3], 16: [4, 4] } as const;
export type PerSheet = keyof typeof SHEET_GRID;

/** Print several pages per A4 sheet (handouts, saving paper). */
export async function nUp(file: File, perSheet: PerSheet): Promise<OutputFile> {
  const src = await loadPdf(file);
  const out = await PDFDocument.create();
  const embedded = await embedUpright(out, src.getPages());
  const [cols, rows] = SHEET_GRID[perSheet];
  const [W, H] = cols > rows ? [841.89, 595.28] : [595.28, 841.89];
  const gap = 12;
  const width = (W - gap * (cols + 1)) / cols;
  const height = (H - gap * (rows + 1)) / rows;
  for (let i = 0; i < embedded.length; i += perSheet) {
    const sheet = out.addPage([W, H]);
    embedded.slice(i, i + perSheet).forEach((page, k) => {
      const row = Math.floor(k / cols);
      fitUpright(sheet, page, { x: gap + (k % cols) * (width + gap), y: H - (row + 1) * (height + gap), width, height });
    });
  }
  return { name: `${baseName(file.name)}_${perSheet}up.pdf`, blob: pdfBlob(await out.save({ useObjectStreams: true })) };
}

export type StampPosition = "bottom-right" | "bottom-left" | "top-right" | "top-left" | "center";

/** Place an image (signature, logo, stamp) on the chosen pages. widthPct = % of page width. */
export async function addImageStamp(
  file: File,
  image: File,
  position: StampPosition,
  widthPct: number,
  indices?: number[]
): Promise<OutputFile> {
  const doc = await loadPdf(file);
  let img;
  try {
    const { bytes, kind } = await imageBytes((await toBrowserImages(image))[0]);
    img = kind === "jpg" ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
  } catch {
    throw new Error(`${image.name}: this image format could not be read.`);
  }
  const targets = new Set(indices ?? doc.getPageIndices());
  const margin = 28;
  doc.getPages().forEach((page, i) => {
    if (!targets.has(i)) return;
    drawUpright(page, (width, height) => {
      const w = (width * Math.min(90, Math.max(5, widthPct))) / 100;
      const h = (w * img.height) / img.width;
      const x = position.endsWith("left") ? margin : position === "center" ? (width - w) / 2 : width - margin - w;
      const y = position.startsWith("top") ? height - margin - h : position === "center" ? (height - h) / 2 : margin;
      page.drawImage(img, { x, y, width: w, height: h });
    });
  });
  return { name: `${baseName(file.name)}_signed.pdf`, blob: pdfBlob(await doc.save({ useObjectStreams: true })) };
}

export interface PdfMeta {
  title: string;
  author: string;
  subject: string;
  keywords: string;
}

export async function readMetadata(file: File): Promise<PdfMeta> {
  const doc = await loadPdf(file);
  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
  };
}

/** Rewrite document properties; `strip` blanks everything incl. creator/producer/dates. */
export async function writeMetadata(file: File, meta: PdfMeta, strip: boolean): Promise<OutputFile> {
  const doc = await loadPdf(file);
  const m = strip ? { title: "", author: "", subject: "", keywords: "" } : meta;
  doc.setTitle(m.title);
  doc.setAuthor(m.author);
  doc.setSubject(m.subject);
  doc.setKeywords(m.keywords.split(",").map((k) => k.trim()).filter(Boolean));
  if (strip) {
    doc.setCreator("");
    doc.setProducer("");
    doc.setCreationDate(new Date(0));
    doc.setModificationDate(new Date(0));
    doc.catalog.delete(PDFName.of("Metadata")); // XMP stream repeats author/title/tool
  }
  return {
    name: `${baseName(file.name)}${strip ? "_clean" : ""}.pdf`,
    blob: pdfBlob(await doc.save({ useObjectStreams: true, updateFieldAppearances: false })),
  };
}
