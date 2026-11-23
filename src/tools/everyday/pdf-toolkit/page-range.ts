/**
 * Parse a human page list ("1-3, 5, 8-", "4-2") into 0-based page indices.
 * Order is kept (so the same syntax reorders pages); "a-" runs to the last page;
 * a descending range ("4-2") yields 4,3,2.
 */
export function parsePageRange(input: string, pageCount: number): number[] {
  const text = input.trim();
  if (!text) throw new Error("Enter at least one page number.");

  const out: number[] = [];
  for (const raw of text.split(/[,;\s]+/).filter(Boolean)) {
    const m = raw.match(/^(\d+)?(?:(-)(\d+)?)?$/);
    if (!m || (!m[1] && !m[3])) throw new Error(`"${raw}" is not a page or range.`);

    const start = m[1] ? Number(m[1]) : 1;
    const end = m[2] ? (m[3] ? Number(m[3]) : pageCount) : start;
    for (const n of [start, end]) {
      if (n < 1 || n > pageCount) {
        throw new Error(`Page ${n} does not exist (this PDF has ${pageCount} page${pageCount === 1 ? "" : "s"}).`);
      }
    }
    const step = end >= start ? 1 : -1;
    for (let p = start; step > 0 ? p <= end : p >= end; p += step) out.push(p - 1);
  }
  return out;
}
