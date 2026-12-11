/**
 * Box Pusher rules, adapted from the CC0 "Basic Sokoban" by Steven Lambert
 * (https://gist.github.com/straker/2fddb507d4bb6bec54ea2fdb022d020c).
 * The levels are original to this site; scripts/check-games.mjs solves every one.
 * Signs: # wall, @ player, + player on a mark, $ crate, * crate on a mark, . mark.
 */
import { LEVELS } from "./boxes-levels";

export interface Warehouse {
  width: number;
  height: number;
  walls: ReadonlySet<number>;
  goals: ReadonlySet<number>;
  crates: ReadonlySet<number>;
  player: number;
}

export function parseLevel(level: string): Warehouse {
  const lines = level.split("\n");
  const width = Math.max(...lines.map((line) => line.length));
  const cells = lines.flatMap((line) => [...line.padEnd(width)]);
  const where = (signs: string) => cells.flatMap((cell, index) => (signs.includes(cell) ? [index] : []));
  return {
    width,
    height: lines.length,
    walls: new Set(where("#")),
    goals: new Set(where(".+*")),
    crates: new Set(where("$*")),
    player: where("@+")[0],
  };
}

export const openLevel = (index: number) => parseLevel(LEVELS[index]);

/** The warehouse after one step, or the same object when the way is blocked. */
export function step(state: Warehouse, dx: number, dy: number): Warehouse {
  const move = dx + dy * state.width;
  const next = state.player + move;
  if (state.walls.has(next)) return state;
  if (!state.crates.has(next)) return { ...state, player: next };
  const beyond = next + move;
  if (state.walls.has(beyond) || state.crates.has(beyond)) return state;
  const crates = new Set(state.crates);
  crates.delete(next);
  crates.add(beyond);
  return { ...state, crates, player: next };
}

export const isCleared = ({ crates, goals }: Warehouse) => [...crates].every((crate) => goals.has(crate));
