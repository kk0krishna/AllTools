import { PDFDocument, PDFName } from "pdf-lib";
import { canvasToBlob, renderPageToCanvas } from "@/lib/pdfjs";
import { baseName, loadPdf, pdfBlob, type OutputFile } from "../engine";
import type { ToolResult } from "../types";
import { extractContent, withPdfjs } from "./extract";
import { diffLines } from "./diff";
import { textOf, toLines } from "./layout";
import { missingFonts, readXmp } from "./pdfa";

type Progress = (s: string) => void;

const PAPER_NAMES: [string, number, number][] = [
  ["A3", 842, 1191], ["A4", 595, 842], ["A5", 420, 595], ["A6", 298, 420], ["Letter", 612, 792], ["Legal", 612, 1008],
];

export async function describePdf(file: File): Promise<string> {
  const head = new TextDecoder("latin1").decode(await file.slice(0, 2048).arrayBuffer());
  const lines: string[] = [`File: ${file.name}`, `Size: ${(file.size / 1024).toFixed(1)} KB`];
  await withPdfjs(file, async (doc) => {
    const { info } = (await doc.getMetadata()) as unknown as { info: Record<string, unknown> };
    const date = (v: unknown) => (typeof v === "string" ? v.replace(/^D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?.*$/, (_, y, m = "01", d = "01", h = "00", i = "00") => `${y}-${m}-${d} ${h}:${i}`) : "");
    const add = (label: string, v: unknown) => v && lines.push(`${label}: ${v}`);
    add("PDF version", info.PDFFormatVersion);
    add("Title", info.Title);
    add("Author", info.Author);
    add("Subject", info.Subject);
    add("Keywords", info.Keywords);
    add("Created with", info.Creator);
    add("Produced by", info.Producer);
    add("Created", date(info.CreationDate));
    add("Modified", date(info.ModDate));
    lines.push(`Pages: ${doc.numPages}`);
    const sizes = new Map<string, number>();
    for (let n = 1; n <= doc.numPages; n++) {
      const v = (await doc.getPage(n)).getViewport({ scale: 1 });
      const [s, l] = [Math.min(v.width, v.height), Math.max(v.width, v.height)];
      const name = PAPER_NAMES.find(([, a, b]) => Math.abs(a - s) < 4 && Math.abs(b - l) < 4)?.[0];
      const inMm = (p: number) => Math.round((p * 25.4) / 72);
      const key = `${name ? `${name} ` : ""}${inMm(v.width)} × ${inMm(v.height)} mm`;
      sizes.set(key, (sizes.get(key) ?? 0) + 1);
    }
    lines.push(`Page size: ${[...sizes].map(([k, n]) => (sizes.size > 1 ? `${k} (${n})` : k)).join(", ")}`);
    lines.push(`Bookmarks: ${(await doc.getOutline())?.length ?? 0}`);
    lines.push(`Attachments: ${(await doc.getAttachments())?.size ?? 0}`);
    lines.push(`Fillable form: ${info.IsAcroFormPresent ? "yes" : "no"}`);
    lines.push(`Signed: ${info.IsSignaturesPresent ? "yes" : "no"}`);
  });
  lines.push(`Optimized for web: ${/\/Linearized/.test(head) ? "yes" : "no"}`);
  try {
    const doc = await loadPdf(file);
    const part = /pdfaid:part(?:>|=["'])\s*(\d)/.exec(await readXmp(doc))?.[1];
    lines.push("Encrypted: no", `Claims PDF/A: ${part ? `yes (part ${part})` : "no"}`);
    const missing = missingFonts(doc);
    lines.push(`Fonts not embedded: ${missing.length ? missing.join(", ") : "none"}`);
    lines.push(`Tagged for accessibility: ${doc.catalog.has(PDFName.of("StructTreeRoot")) ? "yes" : "no"}`);
  } catch {
    lines.push("Encrypted: yes, or parts of the file could not be read");
  }
  return lines.join("\n");
}

export async function searchPdfs(files: File[], query: string, matchCase: boolean, progress: Progress): Promise<string> {
  const q = query.trim();
  if (!q) throw new Error("Enter the text to look for.");
  const fold = (s: string) => (matchCase ? s : s.toLowerCase());
  const needle = fold(q).replace(/\s+/g, " ");
  const CONTEXT = 45;
  const out: string[] = [];
  let total = 0;
  for (const [i, file] of files.entries()) {
    progress(`Searching file ${i + 1} of ${files.length}`);
    const hits: string[] = [];
    const pages = await extractContent(file, { images: false });
    pages.forEach((p, n) => {
      const text = toLines(p.pieces).map((l) => textOf(l.runs)).join(" ").replace(/\s+/g, " ");
      const hay = fold(text);
      for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + needle.length)) {
        hits.push(`  Page ${n + 1}: …${text.slice(Math.max(0, at - CONTEXT), at)}[${text.slice(at, at + needle.length)}]${text.slice(at + needle.length, at + needle.length + CONTEXT)}…`);
      }
    });
    total += hits.length;
    const scanned = pages.every((p) => p.pieces.length === 0) ? " (scan without text: run PDF OCR first)" : "";
    out.push(`${file.name}: ${hits.length} match${hits.length === 1 ? "" : "es"}${scanned}`, ...hits, "");
  }
  return `${total} match${total === 1 ? "" : "es"} for "${q}"\n\n${out.join("\n")}`.trimEnd();
}

const COMPARE_DPI = 110;
/** Colour differences below this are anti-aliasing noise. */
const TOLERANCE = 60;

/** Grey = same, red = only in the first file, green = only in the second. */
function overlayDiff(a: HTMLCanvasElement | null, b: HTMLCanvasElement | null): { canvas: HTMLCanvasElement; changed: number } {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(a?.width ?? 0, b?.width ?? 0);
  canvas.height = Math.max(a?.height ?? 0, b?.height ?? 0);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const pixels = (src: HTMLCanvasElement | null) => {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (src) ctx.drawImage(src, 0, 0);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  };
  const A = pixels(a).data;
  const out = pixels(b);
  const B = out.data;
  let changed = 0;
  for (let i = 0; i < B.length; i += 4) {
    const ya = A[i] * 0.299 + A[i + 1] * 0.587 + A[i + 2] * 0.114;
    const yb = B[i] * 0.299 + B[i + 1] * 0.587 + B[i + 2] * 0.114;
    const delta = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
    const rgb = delta <= TOLERANCE ? [(yb + 510) / 3, (yb + 510) / 3, (yb + 510) / 3] : ya < yb ? [220, 38, 38] : [22, 163, 74];
    if (delta > TOLERANCE) changed++;
    [B[i], B[i + 1], B[i + 2]] = rgb;
  }
  ctx.putImageData(out, 0, 0);
  return { canvas, changed };
}

export async function comparePdfs(first: File, second: File, progress: Progress): Promise<ToolResult> {
  const out = await PDFDocument.create();
  const changedPages: number[] = [];
  await withPdfjs(first, (a) => withPdfjs(second, async (b) => {
    const total = Math.max(a.numPages, b.numPages);
    for (let n = 1; n <= total; n++) {
      progress(`Comparing page ${n} of ${total}`);
      const left = n <= a.numPages ? await renderPageToCanvas(await a.getPage(n), COMPARE_DPI / 72) : null;
      const right = n <= b.numPages ? await renderPageToCanvas(await b.getPage(n), COMPARE_DPI / 72) : null;
      const { canvas, changed } = overlayDiff(left, right);
      if (changed > 0 || !left || !right) changedPages.push(n);
      const img = await out.embedPng(await (await canvasToBlob(canvas, "image/png")).arrayBuffer());
      const s = 72 / COMPARE_DPI;
      out.addPage([canvas.width * s, canvas.height * s]).drawImage(img, { x: 0, y: 0, width: canvas.width * s, height: canvas.height * s });
    }
  }));
  const textLines = async (f: File) => (await extractContent(f, { images: false })).flatMap((p) => toLines(p.pieces).map((l) => textOf(l.runs).trim()));
  const diff = diffLines(await textLines(first), await textLines(second));
  const report = changedPages.length === 0 && diff.length === 0
    ? "The two PDFs look the same: no visible or text differences."
    : `${changedPages.length ? `Pages that look different: ${changedPages.join(", ")}` : "The pages look the same."}\nIn the comparison PDF, red is only in "${first.name}" and green is only in "${second.name}".\n\n${
      diff.length ? `Text changes:\n${diff.slice(0, 500).map((d) => `${d.kind === "removed" ? "−" : "+"} ${d.text}`).join("\n")}${diff.length > 500 ? `\n…and ${diff.length - 500} more` : ""}` : "No text changes."}`;
  return { report, files: [{ name: `${baseName(first.name)}_vs_${baseName(second.name)}.pdf`, blob: pdfBlob(await out.save({ useObjectStreams: true })) }] };
}

export async function extractImages(file: File, minPx: number, progress: Progress): Promise<OutputFile[]> {
  const pages = await extractContent(file, { minPx, onPage: (d, t) => progress(`Reading page ${d} of ${t}`) });
  const out = pages.flatMap((p, n) => p.images.map((img, i) => ({
    name: `${baseName(file.name)}_p${n + 1}_${i + 1}.png`, blob: new Blob([img.png as BlobPart], { type: "image/png" }),
  })));
  if (out.length === 0) throw new Error("No pictures of that size found in this PDF.");
  return out;
}

const OCR_DPI = 250;

/** Put an invisible text layer over the untouched pages, so scans can be searched and copied. */
export async function ocrPdf(file: File, language: string, skipText: boolean, progress: Progress): Promise<ToolResult> {
  const { createWorker } = await import("tesseract.js");
  const { drawUpright, embedUpright, fitUpright } = await import("./page-space");
  const doc = await loadPdf(file);
  progress("Loading the text reader…");
  const worker = await createWorker(language);
  const text: string[] = [];
  let skipped = 0;
  try {
    await withPdfjs(file, async (src) => {
      for (let n = 1; n <= src.numPages; n++) {
        progress(`Reading page ${n} of ${src.numPages}`);
        const page = await src.getPage(n);
        const existing = (await page.getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ").trim();
        if (skipText && existing.length > 20) {
          skipped++;
          text.push(existing);
          continue;
        }
        const canvas = await renderPageToCanvas(page, OCR_DPI / 72);
        const { data } = await worker.recognize(canvas, { pdfTextOnly: true }, { pdf: true, text: true });
        canvas.width = canvas.height = 0;
        page.cleanup();
        text.push(data.text.trim());
        if (!data.pdf || !data.text.trim()) continue;
        const layer = await PDFDocument.load(new Uint8Array(data.pdf), { updateMetadata: false });
        const target = doc.getPage(n - 1);
        const [embedded] = await embedUpright(doc, layer.getPages());
        drawUpright(target, (width, height) => fitUpright(target, embedded, { x: 0, y: 0, width, height }));
      }
    });
  } finally {
    await worker.terminate();
  }
  if (!text.some(Boolean)) throw new Error("No text could be recognised. Check the language and the scan quality.");
  const name = baseName(file.name);
  return {
    files: [
      { name: `${name}_searchable.pdf`, blob: pdfBlob(await doc.save({ useObjectStreams: true })) },
      { name: `${name}.txt`, blob: new Blob([text.join("\n\n")], { type: "text/plain;charset=utf-8" }) },
    ],
    report: skipped ? `${skipped} page(s) already had text and were left as they are.` : undefined,
  };
}
