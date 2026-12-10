import type { PDFDocumentProxy } from "pdfjs-dist";
import type { OutlineEntry } from "./booklet";

interface PdfjsOutlineNode {
  title: string;
  bold?: boolean;
  italic?: boolean;
  color?: Uint8ClampedArray;
  dest?: string | unknown[] | null;
  url?: string | null;
  items?: PdfjsOutlineNode[];
}

interface TextItemLike {
  str?: string;
  transform?: number[];
  height?: number;
  fontName?: string;
}

export interface SearchHit {
  page: number;
  snippet: string;
}

const rgbToHex = (c?: Uint8ClampedArray): string | undefined => {
  if (!c || c.length < 3) return undefined;
  const [r, g, b] = [c[0], c[1], c[2]];
  if (r === 0 && g === 0 && b === 0) return undefined;
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
};

/** Read rich bookmark entries (including styles, colors, URLs, named destinations) from an opened PDF. */
export async function readRichOutline(doc: PDFDocumentProxy): Promise<OutlineEntry[]> {
  const tree = (await doc.getOutline()) as PdfjsOutlineNode[] | null;
  if (!tree?.length) return [];
  const entries: OutlineEntry[] = [];

  const walk = async (nodes: PdfjsOutlineNode[], level: number) => {
    for (const n of nodes) {
      let page = 1;
      let namedDest: string | undefined;
      try {
        let dest = n.dest;
        if (typeof dest === "string") {
          namedDest = dest;
          dest = await doc.getDestination(dest);
        }
        if (Array.isArray(dest) && dest[0]) {
          page = (await doc.getPageIndex(dest[0] as never)) + 1;
        }
      } catch {
        page = 1;
      }
      entries.push({
        title: (n.title || "Untitled").trim(),
        page: Math.max(1, Math.min(doc.numPages, page)),
        level,
        bold: Boolean(n.bold),
        italic: Boolean(n.italic),
        color: rgbToHex(n.color),
        url: n.url ?? undefined,
        namedDest,
      });
      if (n.items?.length) await walk(n.items, level + 1);
    }
  };

  await walk(tree, 0);
  return entries;
}

interface CandidateLine {
  page: number;
  y: number;
  text: string;
  size: number;
  bold: boolean;
}

const CHAPTER_PREFIX = /^(?:chapter|unit|part|section|module|appendix|\d{1,2}(?:\.\d{1,2}){0,2})[.:\s)\-–—]+\S/i;

/** Heuristic offline heading detector using pdf.js text runs, font sizes, bold weights, and layout. */
export async function detectHeadingsFromPdf(
  doc: PDFDocumentProxy,
  onProgress?: (done: number, total: number) => void,
): Promise<OutlineEntry[]> {
  const sizeHistogram = new Map<number, number>();
  const rawLines: CandidateLine[] = [];
  const lineFreq = new Map<string, Set<number>>();

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const styles = (content as { styles?: Record<string, { fontFamily?: string }> }).styles ?? {};
    const rows = new Map<number, { items: { x: number; text: string; size: number; bold: boolean }[] }>();

    for (const raw of content.items as TextItemLike[]) {
      const text = raw.str ?? "";
      if (!text.trim() || !raw.transform) continue;
      const y = Math.round(raw.transform[5] / 3) * 3;
      const x = raw.transform[4];
      const size = Math.round((Math.hypot(raw.transform[0], raw.transform[1]) || raw.height || 10) * 2) / 2;
      const fontMeta = `${raw.fontName ?? ""} ${styles[raw.fontName ?? ""]?.fontFamily ?? ""}`;
      const bold = /bold|black|heavy|semibold|demi/i.test(fontMeta);
      const bucket = Math.round(size);
      sizeHistogram.set(bucket, (sizeHistogram.get(bucket) ?? 0) + text.trim().length);
      const row = rows.get(y) ?? { items: [] };
      row.items.push({ x, text, size, bold });
      rows.set(y, row);
    }

    const sortedRows = [...rows.entries()].sort((a, b) => b[0] - a[0]);
    for (const [y, row] of sortedRows) {
      row.items.sort((a, b) => a.x - b.x);
      const joined = row.items.map((i) => i.text).join(" ").replace(/\s+/g, " ").trim();
      if (joined.length < 3 || joined.length > 105) continue;
      if (/^(page\s*)?\d+$/i.test(joined) || /^https?:\/\/|^@|t\.me\//i.test(joined)) continue;
      const maxSize = Math.max(...row.items.map((i) => i.size));
      const allBold = row.items.filter((i) => i.text.trim()).every((i) => i.bold);
      const norm = joined.toLowerCase();
      const pagesSeen = lineFreq.get(norm) ?? new Set<number>();
      pagesSeen.add(p);
      lineFreq.set(norm, pagesSeen);
      rawLines.push({ page: p, y, text: joined, size: maxSize, bold: allBold });
    }

    if (p % 15 === 0 || p === doc.numPages) {
      onProgress?.(p, doc.numPages);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  let bodySize = 11;
  let bestWeight = -1;
  for (const [sz, weight] of sizeHistogram) {
    if (weight > bestWeight && sz >= 6 && sz <= 20) {
      bestWeight = weight;
      bodySize = sz;
    }
  }

  const picked: CandidateLine[] = [];
  const seenPerPage = new Set<string>();
  const repeatLimit = Math.max(3, Math.floor(doc.numPages * 0.25));

  for (const line of rawLines) {
    if ((lineFreq.get(line.text.toLowerCase())?.size ?? 0) >= repeatLimit) continue;
    const words = line.text.split(/\s+/).length;
    if (words > 14) continue;
    const isNumbered = CHAPTER_PREFIX.test(line.text);
    const isLarger = line.size >= bodySize * 1.18;
    const isProminentCaps =
      words <= 9 &&
      /[A-Z]{3,}/.test(line.text) &&
      line.text === line.text.toUpperCase() &&
      line.size >= bodySize * 0.98 &&
      !/[.;]$/.test(line.text);
    const isBoldHeading = line.bold && words <= 9 && line.size >= bodySize * 1.02 && !/[.,;]$/.test(line.text);

    if (!(isLarger || (isNumbered && (line.bold || line.size >= bodySize)) || isProminentCaps || isBoldHeading)) continue;

    const dedupKey = `${line.page}:${line.text.toLowerCase()}`;
    if (seenPerPage.has(dedupKey)) continue;
    seenPerPage.add(dedupKey);
    picked.push(line);
  }

  // Group distinct large sizes into heading tiers (0 = largest, 1 = medium, 2 = smaller)
  const distinctSizes = [...new Set(picked.map((l) => Math.round(l.size)))].sort((a, b) => b - a);
  const topCutoff = distinctSizes[0] ?? bodySize * 1.3;
  const midCutoff = distinctSizes.length > 1 ? distinctSizes[1] : bodySize * 1.15;

  const out: OutlineEntry[] = [];
  for (const line of picked) {
    let rawLevel = 2;
    if (line.size >= topCutoff - 0.5) rawLevel = 0;
    else if (line.size >= midCutoff - 0.5 || /^\d+[.\s]/.test(line.text)) rawLevel = distinctSizes.length > 1 ? 1 : 0;
    const prevLevel = out.at(-1)?.level ?? -1;
    out.push({
      title: line.text,
      page: line.page,
      level: Math.min(rawLevel, prevLevel + 1),
      bold: rawLevel === 0,
    });
  }

  // Normalize if the first heading ended up nested
  if (out.length > 0 && out[0].level > 0) {
    const shift = out[0].level;
    return out.map((e) => ({ ...e, level: Math.max(0, e.level - shift) }));
  }
  return out;
}

/** Search text across all pages of a loaded PDF and return matching excerpts. */
export async function searchPdfText(doc: PDFDocumentProxy, query: string, maxResults = 120): Promise<SearchHit[]> {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const hits: SearchHit[] = [];

  for (let p = 1; p <= doc.numPages && hits.length < maxResults; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const joined = (content.items as TextItemLike[]).map((i) => i.str ?? "").join(" ").replace(/\s+/g, " ");
    let from = 0;
    while (hits.length < maxResults) {
      const idx = joined.toLowerCase().indexOf(needle, from);
      if (idx < 0) break;
      const start = Math.max(0, idx - 32);
      const end = Math.min(joined.length, idx + needle.length + 48);
      const prefix = start > 0 ? "…" : "";
      const suffix = end < joined.length ? "…" : "";
      hits.push({ page: p, snippet: `${prefix}${joined.slice(start, end).trim()}${suffix}` });
      from = idx + needle.length;
    }
    if (p % 20 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  return hits;
}
