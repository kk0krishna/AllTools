/**
 * Mancala (Kalah) rules, adapted from https://github.com/josephsivits/mancala-js (4e268b8),
 * MIT, (c) 2025 Joseph Sivits. The computer player was written for this site.
 * Pits 0 to 5 and store 6 belong to player 0; pits 7 to 12 and store 13 to player 1.
 */
export type Player = 0 | 1;

export interface Mancala {
  pits: readonly number[];
  turn: Player;
  over: boolean;
  /** Pit where the last stone landed. */
  last: number | null;
}

const STORES = [6, 13] as const;
export const pitsOf = (player: Player) => [0, 1, 2, 3, 4, 5].map((pit) => pit + player * 7);
const owns = (player: Player, pit: number) => pit !== STORES[player] && Math.floor(pit / 7) === player;

export const newMancala = (): Mancala => ({
  pits: Array.from({ length: 14 }, (_, pit) => (pit % 7 === 6 ? 0 : 4)),
  turn: 0,
  over: false,
  last: null,
});

export const legalPits = ({ pits, turn, over }: Mancala) => (over ? [] : pitsOf(turn).filter((pit) => pits[pit] > 0));

export function sow(state: Mancala, pit: number): Mancala {
  if (!legalPits(state).includes(pit)) return state;
  const { turn } = state;
  const pits = [...state.pits];
  const other = (1 - turn) as Player;
  let stones = pits[pit];
  pits[pit] = 0;
  let at = pit;
  while (stones > 0) {
    at = (at + 1) % 14;
    if (at === STORES[other]) continue;
    pits[at]++;
    stones--;
  }
  // The last stone in an empty pit of your own takes itself and the pit opposite.
  if (owns(turn, at) && pits[at] === 1) {
    pits[STORES[turn]] += pits[12 - at] + 1;
    pits[at] = 0;
    pits[12 - at] = 0;
  }
  const over = ([0, 1] as const).some((player) => pitsOf(player).every((own) => pits[own] === 0));
  if (over) {
    for (const player of [0, 1] as const) {
      for (const own of pitsOf(player)) {
        pits[STORES[player]] += pits[own];
        pits[own] = 0;
      }
    }
  }
  return { pits, turn: at === STORES[turn] ? turn : other, over, last: at };
}

/** Store of `player` minus the other store. */
export const lead = ({ pits }: Mancala, player: Player) => pits[STORES[player]] - pits[STORES[1 - player]];

function search(state: Mancala, depth: number, alpha: number, beta: number, me: Player): number {
  const options = legalPits(state);
  if (depth === 0 || options.length === 0) return lead(state, me);
  const mine = state.turn === me;
  let best = mine ? -Infinity : Infinity;
  for (const pit of options) {
    const value = search(sow(state, pit), depth - 1, alpha, beta, me);
    best = mine ? Math.max(best, value) : Math.min(best, value);
    if (mine) alpha = Math.max(alpha, best);
    else beta = Math.min(beta, best);
    if (alpha >= beta) break;
  }
  return best;
}

/** Best pit for the player to move, looking `depth` turns ahead. */
export function choosePit(state: Mancala, depth: number): number {
  const scored = legalPits(state).map((pit) => ({ pit, value: search(sow(state, pit), depth - 1, -Infinity, Infinity, state.turn) }));
  return scored.reduce((best, option) => (option.value > best.value ? option : best)).pit;
}
