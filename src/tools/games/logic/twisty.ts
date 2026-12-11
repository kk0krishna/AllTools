/** The moves of a 3×3×3 twisty cube, kept as small blocks with a place and three axes. */
import { pick } from "./random";

export type Axis = 0 | 1 | 2;
export type Vec = readonly [number, number, number];

export interface Turn {
  axis: Axis;
  /** -1, 0 or 1: which of the three layers along the axis. */
  layer: -1 | 0 | 1;
  /** Quarter turns: 1 anticlockwise seen from the positive end, -1 clockwise. */
  way: 1 | -1;
}

export interface Block {
  home: Vec;
  at: Vec;
  /** Where the block's own x, y and z directions point now. */
  axes: readonly [Vec, Vec, Vec];
}

const COORDS = [-1, 0, 1];

export const newCube = (): Block[] =>
  COORDS.flatMap((x) => COORDS.flatMap((y) => COORDS.map((z): Block => ({ home: [x, y, z], at: [x, y, z], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }))));

function rotate([x, y, z]: Vec, axis: Axis, way: 1 | -1): Vec {
  // `+ 0` turns -0 into 0, so places compare equal.
  if (axis === 0) return [x, -z * way + 0, y * way + 0];
  if (axis === 1) return [z * way + 0, y, -x * way + 0];
  return [-y * way + 0, x * way + 0, z];
}

export const inLayer = (block: Block, { axis, layer }: Pick<Turn, "axis" | "layer">) => block.at[axis] === layer;

export const applyTurn = (cube: readonly Block[], turn: Turn): Block[] =>
  cube.map((block) => {
    if (!inLayer(block, turn)) return block;
    const [x, y, z] = block.axes;
    const spin = (axis: Vec) => rotate(axis, turn.axis, turn.way);
    return { ...block, at: spin(block.at), axes: [spin(x), spin(y), spin(z)] };
  });

/** Solved when every side shows one colour; the cube as a whole may be turned any way. */
export function isSolved(cube: readonly Block[]): boolean {
  return [-1, 1].every((side) =>
    ([0, 1, 2] as const).every((axis) => {
      const colours = cube.filter((block) => block.at[axis] === side).map((block) => {
        // The block's own side that faces outwards here.
        const own = block.axes.findIndex((direction) => direction[axis] !== 0);
        return `${own}${block.axes[own][axis] * side}`;
      });
      return colours.every((colour) => colour === colours[0]);
    }),
  );
}

/** Random outer turns, never turning the same face twice running. */
export function scramble(count: number): Turn[] {
  const turns: Turn[] = [];
  while (turns.length < count) {
    const turn: Turn = { axis: pick([0, 1, 2] as const), layer: pick([-1, 1] as const), way: pick([1, -1] as const) };
    const last = turns.at(-1);
    if (last?.axis !== turn.axis || last.layer !== turn.layer) turns.push(turn);
  }
  return turns;
}
