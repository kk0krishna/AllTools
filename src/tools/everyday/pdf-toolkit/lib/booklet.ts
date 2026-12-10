/** Page order for a folded booklet: two pages per side, -1 = blank. */
export function bookletOrder(pages: number): [number, number][] {
  const total = Math.ceil(pages / 4) * 4;
  const at = (i: number) => (i < pages ? i : -1);
  const sides: [number, number][] = [];
  for (let s = 0; s < total / 4; s++) {
    sides.push([at(total - 1 - 2 * s), at(2 * s)]); // front
    sides.push([at(2 * s + 1), at(total - 2 - 2 * s)]); // back
  }
  return sides;
}

export interface OutlineEntry {
  title: string;
  page: number; // 1-based
  level: number; // 0 = top
  bold?: boolean;
  italic?: boolean;
  color?: string; // "#rrggbb"
  url?: string;
  namedDest?: string;
}

/** One bookmark per line: "3 Chapter title". Leading spaces, tabs or dashes make it a sub-bookmark. */
export function parseOutline(text: string, pageCount: number): OutlineEntry[] {
  const out: OutlineEntry[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const m = /^(\s*-*\s*)(\d+)[\s.:)-]+(.+)$/.exec(raw);
    if (!m) throw new Error(`"${raw.trim()}": start each line with a page number, then the title.`);
    const page = Number(m[2]);
    if (page < 1 || page > pageCount) throw new Error(`Page ${page} does not exist.`);
    const indent = m[1].includes("-") ? m[1].replace(/[^-]/g, "").length : Math.ceil(m[1].replace(/\t/g, "  ").length / 2);
    const parent = out.at(-1)?.level ?? -1;
    out.push({ title: m[3].trim(), page, level: Math.min(indent, parent + 1) });
  }
  if (out.length === 0) throw new Error("Add at least one bookmark.");
  return out;
}

/** Serialize outline entries into indented "page title" text lines. */
export function serializeOutline(entries: OutlineEntry[]): string {
  return entries.map((e) => `${"  ".repeat(Math.max(0, e.level))}${e.page} ${e.title}`).join("\n");
}
