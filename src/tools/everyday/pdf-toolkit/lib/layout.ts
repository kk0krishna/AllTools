/** Pure text-layout logic: positioned pieces → lines → paragraphs, headings and table rows. */
export interface TextPiece {
  text: string;
  x: number;
  y: number; // baseline, from the top
  width: number;
  size: number;
  bold: boolean;
  italic: boolean;
  eol: boolean;
}

export interface Run {
  text: string;
  bold: boolean;
  italic: boolean;
}

export interface Line {
  x: number;
  y: number;
  right: number;
  size: number;
  runs: Run[];
}

export interface Block {
  level: 0 | 1 | 2 | 3; // 0 = paragraph
  bullet: boolean;
  x: number;
  y: number;
  width: number;
  size: number;
  lines: number;
  runs: Run[];
}

export const textOf = (runs: Run[]) => runs.map((r) => r.text).join("");

export function mergeRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    const last = out.at(-1);
    if (last && last.bold === r.bold && last.italic === r.italic) out[out.length - 1] = { ...last, text: last.text + r.text };
    else if (r.text) out.push({ ...r });
  }
  return out;
}

/** Follows the order stored in the PDF, which keeps columns apart. */
export function toLines(pieces: TextPiece[]): Line[] {
  const lines: Line[] = [];
  let cur: Line | null = null;
  let space = false;
  for (const p of pieces) {
    if (!p.text.trim()) {
      // A wide gap between columns is often stored as one stretched space, so the positions decide below
      space ||= p.text.length > 0;
      if (p.eol) cur = null;
      continue;
    }
    const sameLine: boolean = cur !== null && Math.abs(p.y - cur.y) < Math.max(p.size, cur.size) * 0.5 && p.x > cur.x - 1;
    if (!cur || !sameLine) {
      cur = { x: p.x, y: p.y, right: p.x + p.width, size: p.size, runs: [] };
      lines.push(cur);
    } else {
      const gap = p.x - cur.right;
      const prev = textOf(cur.runs);
      if (gap > p.size * 1.8) cur.runs.push({ text: "\t", bold: false, italic: false });
      else if ((space || gap > p.size * 0.18) && !/\s$/.test(prev) && !/^\s/.test(p.text)) cur.runs.push({ text: " ", bold: p.bold, italic: p.italic });
    }
    space = false;
    cur.runs.push({ text: p.text, bold: p.bold, italic: p.italic });
    cur.right = Math.max(cur.right, p.x + p.width);
    cur.size = Math.max(cur.size, p.size);
    if (p.eol) cur = null;
  }
  return lines;
}

/** The font size most characters use. */
export function bodySize(pages: TextPiece[][]): number {
  const count = new Map<number, number>();
  for (const p of pages.flat()) {
    const s = Math.round(p.size * 2) / 2;
    count.set(s, (count.get(s) ?? 0) + p.text.trim().length);
  }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 11;
}

const BULLET = /^\s*([•◦▪‣·●○■–*-])\s+/;
const NUMBERED = /^\s*(\d{1,3}|[a-zA-Z])[.)]\s+/;

function stripBullet(runs: Run[]): Run[] {
  let drop = BULLET.exec(textOf(runs))![0].length;
  return runs.flatMap((r) => {
    const cut = Math.min(drop, r.text.length);
    drop -= cut;
    return cut === r.text.length ? [] : [{ ...r, text: r.text.slice(cut) }];
  });
}

export function toBlocks(pieces: TextPiece[], body: number): Block[] {
  const lines = toLines(pieces);
  const widest = Math.max(1, ...lines.map((l) => l.right - l.x));
  const blocks: Block[] = [];
  let prev: Line | null = null;
  for (const line of lines) {
    const text = textOf(line.runs);
    const ratio = line.size / body;
    const level = ratio > 1.7 ? 1 : ratio > 1.35 ? 2 : ratio > 1.12 ? 3 : 0;
    const bullet = BULLET.test(text);
    const last = blocks.at(-1);
    const gap = prev ? line.y - prev.y : 0;
    const joins = prev && last && !bullet && !NUMBERED.test(text) && last.level === level &&
      gap > 0 && gap < line.size * 1.75 && Math.abs(prev.size - line.size) < 1 &&
      Math.abs(line.x - prev.x) < line.size * 3 && !text.includes("\t") &&
      (level > 0 || prev.right - prev.x > widest * 0.7);
    if (joins && last) {
      const before = textOf(last.runs);
      // A hyphen at the line end usually splits a word
      if (/[a-z]-$/.test(before) && /^[a-z]/.test(text)) {
        const tail = last.runs[last.runs.length - 1];
        last.runs[last.runs.length - 1] = { ...tail, text: tail.text.slice(0, -1) };
      } else if (!/\s$/.test(before)) last.runs.push({ text: " ", bold: line.runs[0].bold, italic: line.runs[0].italic });
      last.runs.push(...line.runs);
      last.width = Math.max(last.width, line.right - last.x);
      last.lines++;
    } else {
      const runs = bullet ? stripBullet(line.runs) : [...line.runs];
      blocks.push({ level, bullet, x: line.x, y: line.y - line.size, width: line.right - line.x, size: line.size, lines: 1, runs });
    }
    prev = line;
  }
  return blocks.map((b) => ({ ...b, runs: mergeRuns(b.runs) }));
}

/** Neighbouring paragraphs with the same number of column gaps form a table. */
export function groupTables(blocks: Block[]): (Block | string[][])[] {
  const cells = (b: Block) => (b.level === 0 && !b.bullet ? textOf(b.runs).split("\t").map((c) => c.trim()) : []);
  const out: (Block | string[][])[] = [];
  for (let i = 0; i < blocks.length; ) {
    const width = cells(blocks[i]).length;
    let end = i + 1;
    while (width > 1 && end < blocks.length && cells(blocks[end]).length === width) end++;
    if (end - i > 1) out.push(blocks.slice(i, end).map(cells));
    else out.push(blocks[i]);
    i = end;
  }
  return out;
}

interface Cell {
  x: number;
  right: number;
  text: string;
}

/** Rebuild table rows from positions: rows share a baseline, columns are overlapping x-ranges. */
export function toGrid(pieces: TextPiece[]): string[][] {
  const rows: { y: number; items: TextPiece[] }[] = [];
  for (const p of pieces.filter((t) => t.text.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.at(-1);
    if (row && Math.abs(p.y - row.y) < Math.max(3, p.size * 0.5)) row.items.push(p);
    else rows.push({ y: p.y, items: [p] });
  }
  const cells = rows.map(({ items }) => {
    const out: Cell[] = [];
    for (const p of [...items].sort((a, b) => a.x - b.x)) {
      const last = out.at(-1);
      if (last && p.x - last.right < p.size * 0.9) {
        last.text += (p.x - last.right > p.size * 0.18 && !last.text.endsWith(" ") ? " " : "") + p.text;
        last.right = Math.max(last.right, p.x + p.width);
      } else out.push({ x: p.x, right: p.x + p.width, text: p.text });
    }
    return out;
  });
  // Only rows with several cells define columns; a long title would glue them together
  const columns: { x: number; right: number }[] = [];
  for (const c of cells.filter((r) => r.length > 1).flat().sort((a, b) => a.x - b.x)) {
    const last = columns.at(-1);
    if (last && c.x < last.right) last.right = Math.max(last.right, c.right);
    else columns.push({ x: c.x, right: c.right });
  }
  return cells.map((row) => {
    const out: string[] = Array(Math.max(1, columns.length)).fill("");
    for (const c of row) {
      const i = Math.max(0, columns.findIndex((k) => c.x < k.right));
      out[i] = out[i] ? `${out[i]} ${c.text.trim()}` : c.text.trim();
    }
    return out;
  });
}

/** "1,234.50" → 1234.5. Codes with leading zeros, phone numbers and dates stay text. */
export function cellValue(text: string): string | number {
  const t = text.trim();
  if (!/^-?(\d{1,3}(,\d{2,3})+|\d+)(\.\d+)?$/.test(t) || /^-?0\d/.test(t) || t.replace(/\D/g, "").length > 15) return text;
  return Number(t.replace(/,/g, ""));
}
