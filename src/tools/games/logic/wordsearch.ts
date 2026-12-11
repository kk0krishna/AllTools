/**
 * Word search generator, ported to TypeScript from
 * https://github.com/bunkat/wordfind (579ef5a), MIT, (c) 2011 BunKat LLC.
 */
import { pick, randomInt } from "./random";

const LETTERS = "abcdefghijklmnoprstuvwy";
const ORIENTATIONS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
const ATTEMPTS = 3;

/** Letters already in place along the word, or -1 when it does not fit. */
function overlapOf(grid: readonly string[], size: number, word: string, x: number, y: number, dx: number, dy: number): number {
  const endX = x + dx * (word.length - 1);
  const endY = y + dy * (word.length - 1);
  if (endX < 0 || endX >= size || endY < 0 || endY >= size) return -1;
  let overlap = 0;
  for (let i = 0; i < word.length; i++) {
    const square = grid[(y + dy * i) * size + x + dx * i];
    if (square === word[i]) overlap++;
    else if (square !== "") return -1;
  }
  // A word lying wholly inside another would have no letter of its own.
  return overlap === word.length ? -1 : overlap;
}

function place(grid: string[], size: number, word: string): boolean {
  let best = 0;
  let spots: { x: number; y: number; dx: number; dy: number }[] = [];
  for (const [dx, dy] of ORIENTATIONS) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const overlap = overlapOf(grid, size, word, x, y, dx, dy);
        if (overlap < best) continue;
        if (overlap > best) spots = [];
        best = overlap;
        spots.push({ x, y, dx, dy });
      }
    }
  }
  if (spots.length === 0) return false;
  const { x, y, dx, dy } = pick(spots);
  for (let i = 0; i < word.length; i++) grid[(y + dy * i) * size + x + dx * i] = word[i];
  return true;
}

export interface WordSearch {
  size: number;
  /** Letters row by row. */
  letters: string[];
}

/** Hides every word in a square of at least `size`, growing it when they do not fit. */
export function makeWordSearch(words: readonly string[], size: number): WordSearch {
  const longestFirst = [...words].sort((a, b) => b.length - a.length);
  for (let side = size; ; side++) {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const grid = Array<string>(side * side).fill("");
      if (!longestFirst.every((word) => place(grid, side, word))) continue;
      return { size: side, letters: grid.map((letter) => letter || LETTERS[randomInt(LETTERS.length)]) };
    }
  }
}

/** Squares from one end to the other when they share a line, otherwise just the first. */
export function lineBetween(from: number, to: number, size: number): number[] {
  const dx = (to % size) - (from % size);
  const dy = Math.floor(to / size) - Math.floor(from / size);
  if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return [from];
  const length = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: length + 1 }, (_, i) => from + i * (Math.sign(dx) + Math.sign(dy) * size));
}
