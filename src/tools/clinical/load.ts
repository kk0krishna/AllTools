import type { Calc } from "./types";

/** Each file in `defs/` is its own download. */
export async function loadCalcs(file: string): Promise<Calc[]> {
  const defs: { default: Calc[] } = await import(`./defs/${file}`);
  return defs.default;
}
