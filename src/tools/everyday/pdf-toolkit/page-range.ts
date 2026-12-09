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

/** The reverse of parsePageRange for 0-based indices: [0,1,2,4] becomes "1-3, 5". Order is kept. */
export function formatPageRange(indices: number[]): string {
  const runs: [number, number][] = [];
  for (const i of indices) {
    const last = runs.at(-1);
    if (last && i === last[1] + 1) last[1] = i;
    else runs.push([i, i]);
  }
  return runs.map(([a, b]) => (a === b ? `${a + 1}` : `${a + 1}-${b + 1}`)).join(", ");
}

/** Parts of a document that is cut after the given 0-based pages, as 1-based ranges. */
export function partsFromCuts(cuts: number[], pageCount: number): string[] {
  const ends = [...new Set([...cuts.filter((c) => c < pageCount - 1), pageCount - 1])].sort((a, b) => a - b);
  return ends.map((end, i) => `${i ? ends[i - 1] + 2 : 1}-${end + 1}`);
}

/** Put neighbouring pages together until the next one would pass the limit. Returns 1-based ranges. */
export function partsBySize(sizes: number[], limit: number): string[] {
  const cuts: number[] = [];
  let sum = 0;
  sizes.forEach((size, i) => {
    if (i > 0 && sum + size > limit) {
      cuts.push(i - 1);
      sum = 0;
    }
    sum += size;
  });
  return partsFromCuts(cuts, sizes.length);
}
