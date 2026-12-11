/**
 * Sudoku generator and solver, ported to TypeScript from
 * https://github.com/robatron/sudoku.js (4362a13), MIT, (c) 2014 Rob McGuire-Dale.
 * Squares are numbered 0 to 80 here instead of A1 to I9.
 */
import { pick, shuffle } from "./random";

const DIGITS = "123456789";
const SQUARES = Array.from({ length: 81 }, (_, index) => index);

const rowOf = (square: number) => Math.floor(square / 9);
const colOf = (square: number) => square % 9;
const boxOf = (square: number) => Math.floor(rowOf(square) / 3) * 3 + Math.floor(colOf(square) / 3);

const UNITS: number[][] = [rowOf, colOf, boxOf].flatMap((unitOf) =>
  Array.from({ length: 9 }, (_, unit) => SQUARES.filter((square) => unitOf(square) === unit)),
);
const UNITS_OF = SQUARES.map((square) => UNITS.filter((unit) => unit.includes(square)));
/** Every square that shares a row, column or box with this one. */
export const PEERS: readonly (readonly number[])[] = SQUARES.map((square) =>
  [...new Set(UNITS_OF[square].flat())].filter((other) => other !== square),
);

/** Possible digits per square. `assign` and `eliminate` change it in place. */
type Candidates = string[];

function assign(candidates: Candidates, square: number, digit: string): boolean {
  return [...candidates[square].replace(digit, "")].every((other) => eliminate(candidates, square, other));
}

function eliminate(candidates: Candidates, square: number, digit: string): boolean {
  if (!candidates[square].includes(digit)) return true;
  candidates[square] = candidates[square].replace(digit, "");
  const left = candidates[square];
  if (left.length === 0) return false;
  // One candidate left: no peer can hold it.
  if (left.length === 1 && !PEERS[square].every((peer) => eliminate(candidates, peer, left))) return false;
  // A digit with one place left in a unit goes there.
  return UNITS_OF[square].every((unit) => {
    const places = unit.filter((other) => candidates[other].includes(digit));
    if (places.length === 0) return false;
    return places.length > 1 || assign(candidates, places[0], digit);
  });
}

function search(candidates: Candidates, reverse: boolean): Candidates | null {
  const open = SQUARES.filter((square) => candidates[square].length > 1);
  if (open.length === 0) return candidates;
  const square = open.reduce((best, other) => (candidates[other].length < candidates[best].length ? other : best));
  const digits = reverse ? [...candidates[square]].reverse() : [...candidates[square]];
  for (const digit of digits) {
    const copy = [...candidates];
    const solved = assign(copy, square, digit) ? search(copy, reverse) : null;
    if (solved) return solved;
  }
  return null;
}

/** Solves an 81-character board where "." is blank. `reverse` tries digits backwards, to look for a second solution. */
export function solve(board: string, reverse = false): string | null {
  const candidates: Candidates = SQUARES.map(() => DIGITS);
  for (const square of SQUARES) {
    if (board[square] !== "." && !assign(candidates, square, board[square])) return null;
  }
  return search(candidates, reverse)?.join("") ?? null;
}

// Solving forwards and backwards meets in the same place only when there is one solution.
const hasOneSolution = (puzzle: string, solution: string) => solve(puzzle) === solution && solve(puzzle, true) === solution;

/** A random finished grid. */
function fullGrid(): string {
  for (;;) {
    const candidates: Candidates = SQUARES.map(() => DIGITS);
    for (const square of shuffle(SQUARES)) {
      if (!assign(candidates, square, pick([...candidates[square]]))) break;
      if (candidates.every((digits) => digits.length === 1)) return candidates.join("");
    }
  }
}

/** A puzzle showing `givens` digits with exactly one solution. Digits are removed one by one while it stays unique. */
export function generate(givens: number): { puzzle: string; solution: string } {
  const solution = fullGrid();
  let puzzle = solution;
  let shown = SQUARES.length;
  for (const square of shuffle(SQUARES)) {
    if (shown === givens) break;
    const fewer = `${puzzle.slice(0, square)}.${puzzle.slice(square + 1)}`;
    if (!hasOneSolution(fewer, solution)) continue;
    puzzle = fewer;
    shown--;
  }
  return shown === givens ? { puzzle, solution } : generate(givens);
}

/** Squares whose digit also appears in their row, column or box. */
export function conflicts(values: readonly string[]): Set<number> {
  return new Set(SQUARES.filter((square) => values[square] && PEERS[square].some((peer) => values[peer] === values[square])));
}
