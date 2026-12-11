/** Sea Battle: two ten by ten seas with five ships each. */
import { pick, randomInt } from "./random";

export const SEA = 10;
const FLEET = [5, 4, 3, 3, 2];

/** Each ship is the list of squares it covers. */
export type Fleet = readonly (readonly number[])[];

export function placeFleet(): Fleet {
  const taken = new Set<number>();
  return FLEET.map((length) => {
    for (;;) {
      const across = Math.random() < 0.5;
      const x = randomInt(across ? SEA - length + 1 : SEA);
      const y = randomInt(across ? SEA : SEA - length + 1);
      const squares = Array.from({ length }, (_, i) => (across ? y * SEA + x + i : (y + i) * SEA + x));
      if (squares.some((square) => taken.has(square))) continue;
      squares.forEach((square) => taken.add(square));
      return squares;
    }
  });
}

export const isHit = (fleet: Fleet, square: number) => fleet.some((ship) => ship.includes(square));
export const sunkShips = (fleet: Fleet, shots: ReadonlySet<number>) => fleet.filter((ship) => ship.every((square) => shots.has(square)));
export const isBeaten = (fleet: Fleet, shots: ReadonlySet<number>) => sunkShips(fleet, shots).length === fleet.length;

const beside = (square: number) => {
  const x = square % SEA;
  return [x > 0 ? square - 1 : -1, x < SEA - 1 ? square + 1 : -1, square - SEA, square + SEA].filter((other) => other >= 0 && other < SEA * SEA);
};

/** The computer's next shot. It uses only what a person could see: hits, misses and sunk ships. */
export function chooseShot(fleet: Fleet, shots: ReadonlySet<number>): number {
  const sunk = new Set(sunkShips(fleet, shots).flat());
  const wounded = [...shots].filter((square) => isHit(fleet, square) && !sunk.has(square));
  const open = (square: number) => square >= 0 && square < SEA * SEA && !shots.has(square);
  // Two hits side by side show which way the ship lies: carry on along that line.
  const inLine = wounded.flatMap((square) =>
    beside(square).filter((other) => open(other) && wounded.includes(2 * square - other) && beside(square).includes(2 * square - other)),
  );
  if (inLine.length > 0) return pick(inLine);
  const nearby = wounded.flatMap(beside).filter(open);
  if (nearby.length > 0) return pick(nearby);
  const all = Array.from({ length: SEA * SEA }, (_, square) => square).filter(open);
  // No ship is shorter than two, so every other square is enough to find them all.
  const spaced = all.filter((square) => ((square % SEA) + Math.floor(square / SEA)) % 2 === 0);
  return pick(spaced.length > 0 ? spaced : all);
}
