import {
  PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFPage, PDFString, StandardFonts, fill, popGraphicsState, pushGraphicsState, rectangle,
  setFillingRgbColor, setGraphicsState,
  NonFullScreenPageMode, ReadingDirection,
} from "pdf-lib";
import { baseName, loadPdf, pdfBlob, type OutputFile } from "../engine";
import { bookletOrder, type OutlineEntry } from "./booklet";
import { drawUpright, embedUpright, fitUpright, makeLabel, mm, parseHex, placeUpright, sendToBack, visualSize } from "./page-space";

export const PAPER: Record<string, [number, number]> = {
  a3: [841.89, 1190.55], a4: [595.28, 841.89], a5: [419.53, 595.28], a6: [297.64, 419.53], letter: [612, 792], legal: [612, 1008],
};

async function finish(doc: PDFDocument, file: File, suffix: string): Promise<OutputFile> {
  return { name: `${baseName(file.name)}_${suffix}.pdf`, blob: pdfBlob(await doc.save({ useObjectStreams: true })) };
}

export interface HeaderFooter {
  header: string;
  footer: string;
  align: "left" | "center" | "right";
  size: number;
  color: string;
}

/** Placeholders: {page} {total} {date} {file}. */
export async function addHeaderFooter(file: File, o: HeaderFooter, indices?: number[]): Promise<OutputFile> {
  if (!o.header.trim() && !o.footer.trim()) throw new Error("Enter a header, a footer, or both.");
  const doc = await loadPdf(file);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const targets = indices ?? doc.getPageIndices();
  const expand = (t: string, i: number) =>
    t.replace(/\{page\}/g, String(i + 1)).replace(/\{total\}/g, String(pages.length))
      .replace(/\{date\}/g, new Date().toLocaleDateString()).replace(/\{file\}/g, baseName(file.name)).trim();
  for (const i of new Set(targets)) {
    const top = expand(o.header, i);
    const bottom = expand(o.footer, i);
    const labels = [top && (await makeLabel(doc, font, top, o.size, parseHex(o.color))), bottom && (await makeLabel(doc, font, bottom, o.size, parseHex(o.color)))];
    drawUpright(pages[i], (w, h) => {
      labels.forEach((l, k) => {
        if (!l) return;
        const x = o.align === "left" ? 36 : o.align === "right" ? w - 36 - l.width : (w - l.width) / 2;
        l.draw(pages[i], x, k === 0 ? h - 24 - o.size : 24);
      });
    });
  }
  return finish(doc, file, "header");
}

export async function overlayPdf(file: File, overlay: File, behind: boolean, repeat: boolean, opacity: number): Promise<OutputFile> {
  const doc = await loadPdf(file);
  const layers = await embedUpright(doc, (await loadPdf(overlay)).getPages());
  doc.getPages().forEach((page, i) => {
    const layer = layers[i] ?? (repeat ? layers[i % layers.length] : undefined);
    if (!layer) return;
    const { width, height } = visualSize(page);
    drawUpright(page, () => {
      if (opacity < 1) {
        const state = page.node.newExtGState("Ov", doc.context.obj({ ca: opacity, CA: opacity }) as PDFDict);
        page.pushOperators(setGraphicsState(state));
      }
      fitUpright(page, layer, { x: 0, y: 0, width, height });
    });
    if (behind) sendToBack(page);
  });
  return finish(doc, file, "overlay");
}

export async function resizePages(file: File, paper: string, orientation: "auto" | "portrait" | "landscape", marginMm: number): Promise<OutputFile> {
  const src = await loadPdf(file);
  const out = await PDFDocument.create();
  for (const p of await embedUpright(out, src.getPages())) {
    const [short, long] = PAPER[paper];
    const wide = orientation === "auto" ? p.width > p.height : orientation === "landscape";
    const [w, h] = wide ? [long, short] : [short, long];
    const m = mm(marginMm);
    fitUpright(out.addPage([w, h]), p, { x: m, y: m, width: w - 2 * m, height: h - 2 * m });
  }
  return finish(out, file, paper);
}

export async function makeBooklet(file: File, paper: "a4" | "a3" | "letter"): Promise<OutputFile> {
  const src = await loadPdf(file);
  const out = await PDFDocument.create();
  const pages = await embedUpright(out, src.getPages());
  const [h, w] = PAPER[paper];
  for (const [left, right] of bookletOrder(pages.length)) {
    const sheet = out.addPage([w, h]);
    if (left >= 0) fitUpright(sheet, pages[left], { x: 0, y: 0, width: w / 2, height: h });
    if (right >= 0) fitUpright(sheet, pages[right], { x: w / 2, y: 0, width: w / 2, height: h });
  }
  return finish(out, file, "booklet");
}

/** Enlarge each page over cols × rows sheets that overlap by `overlapMm` for gluing. */
export async function makePoster(file: File, paper: string, cols: number, rows: number, overlapMm: number): Promise<OutputFile> {
  if (cols * rows < 2) throw new Error("Choose at least two sheets.");
  const src = await loadPdf(file);
  const out = await PDFDocument.create();
  const [w, h] = PAPER[paper];
  const ov = mm(overlapMm);
  for (const p of await embedUpright(out, src.getPages())) {
    const totalW = cols * w - (cols - 1) * ov;
    const totalH = rows * h - (rows - 1) * ov;
    const s = Math.min(totalW / p.width, totalH / p.height);
    const offX = (totalW - p.width * s) / 2;
    const offY = (totalH - p.height * s) / 2;
    for (let r = rows - 1; r >= 0; r--) {
      for (let c = 0; c < cols; c++) {
        placeUpright(out.addPage([w, h]), p, offX - c * (w - ov), offY - r * (h - ov), s);
      }
    }
  }
  return finish(out, file, "poster");
}

export async function halvePages(file: File, vertical: boolean, indices?: number[]): Promise<OutputFile> {
  const src = await loadPdf(file);
  const out = await PDFDocument.create();
  const targets = new Set(indices ?? src.getPageIndices());
  const jobs = src.getPages().flatMap((page, i) => (targets.has(i) ? [{ page, part: 0 }, { page, part: 1 }] : [{ page, part: -1 }]));
  const parts = await embedUpright(out, jobs.map((j) => j.page), (page, k) => {
    const { width: w, height: h } = visualSize(page);
    const part = jobs[k].part;
    if (part < 0) return { x: 0, y: 0, width: w, height: h };
    return vertical
      ? { x: (part * w) / 2, y: 0, width: w / 2, height: h }
      : { x: 0, y: part === 0 ? h / 2 : 0, width: w, height: h / 2 }; // top half first
  });
  for (const p of parts) placeUpright(out.addPage([p.width, p.height]), p, 0, 0, 1);
  return finish(out, file, "halved");
}

/** Recolour with blend modes instead of pictures, so text stays sharp and selectable. */
export async function recolorPdf(file: File, mode: "gray" | "invert"): Promise<OutputFile> {
  const doc = await loadPdf(file);
  for (const page of doc.getPages()) {
    const { x, y, width, height } = page.getMediaBox();
    // Set by hand: "Saturation" is valid PDF, but pdf-lib's own option refuses it
    const blend = page.node.newExtGState("Recolor", doc.context.obj({ BM: mode === "gray" ? "Saturation" : "Difference" }) as PDFDict);
    const tint = mode === "gray" ? 0.5 : 1;
    page.pushOperators(pushGraphicsState(), setGraphicsState(blend), setFillingRgbColor(tint, tint, tint), rectangle(x, y, width, height), fill(), popGraphicsState());
    // Blending needs real white paper below, otherwise empty areas keep their colour
    const paper = doc.context.register(doc.context.flateStream(`q 1 1 1 rg ${x} ${y} ${width} ${height} re f Q\n`));
    (page.node.Contents() as PDFArray).insert(0, paper);
  }
  return finish(doc, file, mode === "gray" ? "gray" : "inverted");
}

export async function setBookmarks(file: File, entries: OutlineEntry[]): Promise<OutputFile> {
  const doc = await loadPdf(file);
  const ctx = doc.context;
  if (entries.length === 0) {
    doc.catalog.delete(PDFName.of("Outlines"));
    doc.catalog.set(PDFName.of("PageMode"), PDFName.of("UseNone"));
    return finish(doc, file, "bookmarks");
  }
  const pages = doc.getPages();
  const root = ctx.nextRef();
  const refs = entries.map(() => ctx.nextRef());
  const parentOf = entries.map((e, i) => {
    for (let j = i - 1; j >= 0; j--) if (entries[j].level < e.level) return j;
    return -1;
  });
  const childrenOf = (p: number) => entries.map((_, i) => i).filter((i) => parentOf[i] === p);
  const visibleCount = (p: number): number => {
    const kids = childrenOf(p);
    return kids.reduce((sum, k) => sum + 1 + visibleCount(k), 0);
  };
  const link = (dict: PDFDict, p: number) => {
    const kids = childrenOf(p);
    if (kids.length === 0) return;
    dict.set(PDFName.of("First"), refs[kids[0]]);
    dict.set(PDFName.of("Last"), refs[kids[kids.length - 1]]);
    dict.set(PDFName.of("Count"), PDFNumber.of(visibleCount(p)));
  };
  entries.forEach((e, i) => {
    const siblings = childrenOf(parentOf[i]);
    const k = siblings.indexOf(i);
    const dict = ctx.obj({}) as PDFDict;
    dict.set(PDFName.of("Title"), PDFHexString.fromText(e.title.trim() || "Untitled"));
    dict.set(PDFName.of("Parent"), parentOf[i] < 0 ? root : refs[parentOf[i]]);
    const url = e.url?.trim();
    const namedDest = e.namedDest?.trim();
    if (url) {
      dict.set(PDFName.of("A"), ctx.obj({ Type: "Action", S: "URI", URI: PDFString.of(url) }));
    } else if (namedDest) {
      dict.set(PDFName.of("Dest"), PDFString.of(namedDest));
    } else {
      const idx = Math.max(0, Math.min(pages.length - 1, Math.round(e.page) - 1));
      dict.set(PDFName.of("Dest"), ctx.obj([pages[idx].ref, PDFName.of("Fit")]));
    }
    const flags = (e.italic ? 1 : 0) | (e.bold ? 2 : 0);
    if (flags > 0) dict.set(PDFName.of("F"), PDFNumber.of(flags));
    const rgbMatch = e.color ? /^#([0-9a-f]{6})$/i.exec(e.color.trim()) : null;
    if (rgbMatch) {
      const hex = rgbMatch[1];
      const r = Number((parseInt(hex.slice(0, 2), 16) / 255).toFixed(3));
      const g = Number((parseInt(hex.slice(2, 4), 16) / 255).toFixed(3));
      const b = Number((parseInt(hex.slice(4, 6), 16) / 255).toFixed(3));
      dict.set(PDFName.of("C"), ctx.obj([r, g, b]));
    }
    if (k > 0) dict.set(PDFName.of("Prev"), refs[siblings[k - 1]]);
    if (k < siblings.length - 1) dict.set(PDFName.of("Next"), refs[siblings[k + 1]]);
    link(dict, i);
    ctx.assign(refs[i], dict);
  });
  const rootDict = ctx.obj({ Type: "Outlines" }) as PDFDict;
  link(rootDict, -1);
  ctx.assign(root, rootDict);
  doc.catalog.set(PDFName.of("Outlines"), root);
  doc.catalog.set(PDFName.of("PageMode"), PDFName.of("UseOutlines"));
  return finish(doc, file, "bookmarks");
}

export interface ViewerSettings {
  pageMode: string;
  pageLayout: string;
  fitWindow: boolean;
  centerWindow: boolean;
  showTitle: boolean;
  hideToolbar: boolean;
  rightToLeft: boolean;
}

export async function setViewerPreferences(file: File, v: ViewerSettings): Promise<OutputFile> {
  const doc = await loadPdf(file);
  doc.catalog.set(PDFName.of("PageMode"), PDFName.of(v.pageMode));
  doc.catalog.set(PDFName.of("PageLayout"), PDFName.of(v.pageLayout));
  const prefs = doc.catalog.getOrCreateViewerPreferences();
  prefs.setFitWindow(v.fitWindow);
  prefs.setCenterWindow(v.centerWindow);
  prefs.setDisplayDocTitle(v.showTitle);
  prefs.setHideToolbar(v.hideToolbar);
  prefs.setNonFullScreenPageMode(NonFullScreenPageMode.UseNone);
  prefs.setReadingDirection(v.rightToLeft ? ReadingDirection.R2L : ReadingDirection.L2R);
  return finish(doc, file, "view");
}

/** Attach pages of several files (PDFs and images already turned into PDFs) behind one another. */
export async function joinBlobs(parts: Blob[], name: string): Promise<OutputFile> {
  const out = await PDFDocument.create();
  for (const part of parts) {
    const src = await PDFDocument.load(await part.arrayBuffer(), { updateMetadata: false });
    (await out.copyPages(src, src.getPageIndices())).forEach((p: PDFPage) => out.addPage(p));
  }
  return { name, blob: pdfBlob(await out.save({ useObjectStreams: true })) };
}
