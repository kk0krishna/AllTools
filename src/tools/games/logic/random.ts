/** Whole number from 0 up to, not including, `max`. */
export const randomInt = (max: number) => Math.floor(Math.random() * max);

export const pick = <T>(list: readonly T[]): T => list[randomInt(list.length)];

/** Fisher-Yates on a copy. */
export function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
