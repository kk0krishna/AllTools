/** Dots and Boxes. Lines are numbered: all horizontal ones row by row, then all vertical ones. */
import { pick } from "./random";

export type Player = 0 | 1;

export interface Dots {
  size: number;
  /** Who drew each line, or null. */
  lines: readonly (Player | null)[];
  /** Who owns each box, or null. */
  boxes: readonly (Player | null)[];
  turn: Player;
}

export const newDots = (size: number): Dots => ({
  size,
  lines: Array(2 * size * (size + 1)).fill(null),
  boxes: Array(size * size).fill(null),
  turn: 0,
});

/** The four lines around a box: top, bottom, left, right. */
export function sidesOf(box: number, size: number): number[] {
  const row = Math.floor(box / size);
  const col = box % size;
  const vertical = size * (size + 1) + row * (size + 1) + col;
  return [box, box + size, vertical, vertical + 1];
}

const drawnAround = ({ lines, size }: Dots, box: number) => sidesOf(box, size).filter((line) => lines[line] !== null).length;
const boxesBeside = ({ boxes, size }: Dots, line: number) => boxes.flatMap((_, box) => (sidesOf(box, size).includes(line) ? [box] : []));

export function drawLine(state: Dots, line: number): Dots {
  if (state.lines[line] !== null) return state;
  const next = { ...state, lines: state.lines.map((owner, at) => (at === line ? state.turn : owner)) };
  const closed = boxesBeside(next, line).filter((box) => drawnAround(next, box) === 4);
  return {
    ...next,
    boxes: state.boxes.map((owner, box) => (closed.includes(box) ? state.turn : owner)),
    turn: closed.length > 0 ? state.turn : ((1 - state.turn) as Player),
  };
}

export const isOver = ({ boxes }: Dots) => boxes.every((owner) => owner !== null);
export const countBoxes = ({ boxes }: Dots, player: Player) => boxes.filter((owner) => owner === player).length;

/** Boxes the opponent could take in a row after this line. */
function giveaway(state: Dots, line: number): number {
  let next = drawLine(state, line);
  const taker = next.turn;
  let given = 0;
  for (;;) {
    const box = next.boxes.findIndex((owner, at) => owner === null && drawnAround(next, at) === 3);
    if (box === -1) return given;
    const before = countBoxes(next, taker);
    next = drawLine({ ...next, turn: taker }, sidesOf(box, next.size).find((side) => next.lines[side] === null)!);
    given += countBoxes(next, taker) - before;
  }
}

/** Takes any box on offer, otherwise gives away as little as it can. `careless` plays at random when no box is open. */
export function chooseLine(state: Dots, careless: boolean): number {
  const open = state.lines.flatMap((owner, line) => (owner === null ? [line] : []));
  const scoring = open.filter((line) => boxesBeside(state, line).some((box) => drawnAround(state, box) === 3));
  if (scoring.length > 0) return pick(scoring);
  if (careless) return pick(open);
  const costs = open.map((line) => giveaway(state, line));
  const least = Math.min(...costs);
  return pick(open.filter((_, at) => costs[at] === least));
}
