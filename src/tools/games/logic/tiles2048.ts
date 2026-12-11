/**
 * 2048 rules, ported to pure functions from game_manager.js in
 * https://github.com/gabrielecirulli/2048 (478b6ec), MIT, (c) 2014 Gabriele Cirulli.
 */
import { pick } from "./random";

export const SIZE = 4;
const WIN_TILE = 2048;

/** Sixteen cells row by row; 0 is empty. */
export type Cells = readonly number[];

export interface MoveResult {
  cells: Cells;
  gained: number;
  moved: boolean;
  /** Cells where two tiles became one. */
  merged: number[];
}

const within = (x: number, y: number) => x >= 0 && x < SIZE && y >= 0 && y < SIZE;

export function slide(cells: Cells, dx: number, dy: number): MoveResult {
  const next = [...cells];
  const merged: number[] = [];
  let gained = 0;
  let moved = false;
  const order = [0, 1, 2, 3];
  // Always traverse from the farthest cell in the chosen direction.
  const xs = dx === 1 ? [...order].reverse() : order;
  const ys = dy === 1 ? [...order].reverse() : order;
  for (const x of xs) {
    for (const y of ys) {
      const from = y * SIZE + x;
      const value = next[from];
      if (!value) continue;
      let farX = x;
      let farY = y;
      while (within(farX + dx, farY + dy) && !next[(farY + dy) * SIZE + farX + dx]) {
        farX += dx;
        farY += dy;
      }
      const beyond = (farY + dy) * SIZE + farX + dx;
      // Only one merge per tile each move.
      if (within(farX + dx, farY + dy) && next[beyond] === value && !merged.includes(beyond)) {
        next[from] = 0;
        next[beyond] = value * 2;
        gained += value * 2;
        merged.push(beyond);
        moved = true;
      } else if (farX !== x || farY !== y) {
        next[from] = 0;
        next[farY * SIZE + farX] = value;
        moved = true;
      }
    }
  }
  return { cells: next, gained, moved, merged };
}

/** A new tile in a random empty cell: 2 nine times out of ten, otherwise 4. */
export function addRandomTile(cells: Cells): { cells: Cells; added: number } {
  const empty = cells.flatMap((value, index) => (value ? [] : [index]));
  if (empty.length === 0) return { cells, added: -1 };
  const added = pick(empty);
  const value = Math.random() < 0.9 ? 2 : 4;
  return { cells: cells.map((old, index) => (index === added ? value : old)), added };
}

export const newBoard = (): Cells => addRandomTile(addRandomTile(Array<number>(SIZE * SIZE).fill(0)).cells).cells;

export const canMove = (cells: Cells) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => slide(cells, dx, dy).moved);

export const hasWon = (cells: Cells) => cells.some((value) => value >= WIN_TILE);
