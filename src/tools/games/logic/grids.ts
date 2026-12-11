/** Rules for the small grid puzzles: Minesweeper, Sliding Puzzle, Lights Off and Nonogram. */
import { randomInt, shuffle } from "./random";

const range = (length: number) => Array.from({ length }, (_, index) => index);

function around(index: number, cols: number, rows: number, steps: readonly (readonly [number, number])[]): number[] {
  const x = index % cols;
  const y = Math.floor(index / cols);
  return steps
    .map(([dx, dy]) => [x + dx, y + dy])
    .filter(([nx, ny]) => nx >= 0 && nx < cols && ny >= 0 && ny < rows)
    .map(([nx, ny]) => ny * cols + nx);
}

const SIDES = [[0, -1], [-1, 0], [1, 0], [0, 1]] as const;
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

// --- Minesweeper -----------------------------------------------------------

export interface MineField {
  cols: number;
  rows: number;
  mines: ReadonlySet<number>;
}

const neighbours = (index: number, { cols, rows }: Pick<MineField, "cols" | "rows">) => around(index, cols, rows, [...SIDES, ...CORNERS]);

/** Mines go anywhere but the first square and its neighbours, so the first press always opens an area. */
export function layMines(cols: number, rows: number, count: number, first: number): MineField {
  const safe = new Set([first, ...neighbours(first, { cols, rows })]);
  const free = range(cols * rows).filter((index) => !safe.has(index));
  return { cols, rows, mines: new Set(shuffle(free).slice(0, count)) };
}

export const minesNear = (field: MineField, index: number) => neighbours(index, field).filter((other) => field.mines.has(other)).length;

/** Squares opened after pressing `index`: the square, and the whole clear area when it touches no mine. */
export function openFrom(field: MineField, opened: ReadonlySet<number>, flagged: ReadonlySet<number>, index: number): Set<number> {
  const next = new Set(opened);
  const queue = [index];
  while (queue.length > 0) {
    const square = queue.pop()!;
    if (next.has(square) || flagged.has(square)) continue;
    next.add(square);
    if (!field.mines.has(square) && minesNear(field, square) === 0) queue.push(...neighbours(square, field));
  }
  return next;
}

// --- Sliding Puzzle --------------------------------------------------------

/** Tiles 1 to n and 0 for the gap. */
export const solvedTiles = (size: number) => range(size * size).map((index) => (index + 1) % (size * size));

/** Slides every tile between `index` and the gap one step towards it, or returns the same array. */
export function slideTiles(tiles: readonly number[], size: number, index: number): readonly number[] {
  const gap = tiles.indexOf(0);
  const sameRow = Math.floor(gap / size) === Math.floor(index / size);
  const sameCol = gap % size === index % size;
  if (index === gap || (!sameRow && !sameCol)) return tiles;
  const step = (sameRow ? 1 : size) * Math.sign(index - gap);
  const next = [...tiles];
  for (let at = gap; at !== index; at += step) next[at] = next[at + step];
  next[index] = 0;
  return next;
}

/** Shuffled by legal slides, so it can always be solved. */
export function shuffledTiles(size: number): readonly number[] {
  let tiles: readonly number[] = solvedTiles(size);
  let before = -1;
  for (let i = 0; i < size * size * 20; i++) {
    const gap = tiles.indexOf(0);
    const options = around(gap, size, size, SIDES).filter((index) => index !== before);
    tiles = slideTiles(tiles, size, options[randomInt(options.length)]);
    before = gap;
  }
  return isSolved(tiles) ? shuffledTiles(size) : tiles;
}

export const isSolved = (tiles: readonly number[]) => tiles.every((tile, index) => tile === (index + 1) % tiles.length);

// --- Lights Off ------------------------------------------------------------

export function pressLight(lights: readonly boolean[], size: number, index: number): boolean[] {
  const flipped = new Set([index, ...around(index, size, size, SIDES)]);
  return lights.map((on, at) => (flipped.has(at) ? !on : on));
}

/** Made by pressing random squares on a dark board, so pressing them again solves it. */
export function newLights(size: number): boolean[] {
  const presses = shuffle(range(size * size)).slice(0, size + 2);
  const lights = presses.reduce((board, index) => pressLight(board, size, index), Array<boolean>(size * size).fill(false));
  return lights.some(Boolean) ? lights : newLights(size);
}

// --- Nonogram --------------------------------------------------------------

/** Lengths of the runs of filled squares in a line; [0] for an empty one. */
export function runsOf(line: readonly boolean[]): number[] {
  const runs = line
    .map((filled) => (filled ? "#" : " "))
    .join("")
    .split(/ +/)
    .filter(Boolean)
    .map((run) => run.length);
  return runs.length > 0 ? runs : [0];
}

export const rowOf = <T>(cells: readonly T[], size: number, row: number) => cells.slice(row * size, (row + 1) * size);
export const colOf = <T>(cells: readonly T[], size: number, col: number) => cells.filter((_, index) => index % size === col);

export interface Clues {
  rows: number[][];
  cols: number[][];
}

export const cluesOf = (filled: readonly boolean[], size: number): Clues => ({
  rows: range(size).map((row) => runsOf(rowOf(filled, size, row))),
  cols: range(size).map((col) => runsOf(colOf(filled, size, col))),
});

export const sameRuns = (a: readonly number[], b: readonly number[]) => a.join() === b.join();
