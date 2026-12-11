/** Tile and dice games: Mahjong Solitaire, Dominoes, Yacht Dice and Gem Swap. */
import { pick, randomInt, shuffle } from "./random";

// --- Mahjong Solitaire -----------------------------------------------------

export interface Place {
  x: number;
  y: number;
  layer: number;
}

export const MAHJONG_COLS = 8;
export const MAHJONG_ROWS = 9;

const block = (layer: number, x: number, y: number, w: number, h: number): Place[] => Array.from({ length: w * h }, (_, i) => ({ layer, x: x + (i % w), y: y + Math.floor(i / w) }));

/** A stepped pyramid of 144 tiles, narrow enough for a phone held upright. */
export const PLACES: readonly Place[] = [...block(0, 0, 0, 8, 9), ...block(1, 1, 1, 6, 7), ...block(2, 2, 2, 4, 5), ...block(3, 3, 2, 2, 5)];

const INDEX = new Map(PLACES.map(({ x, y, layer }, i) => [`${x},${y},${layer}`, i]));
const at = (x: number, y: number, layer: number) => INDEX.get(`${x},${y},${layer}`) ?? -1;
const ABOVE = PLACES.map(({ x, y, layer }) => at(x, y, layer + 1));
const LEFT = PLACES.map(({ x, y, layer }) => at(x - 1, y, layer));
const RIGHT = PLACES.map(({ x, y, layer }) => at(x + 1, y, layer));

/** A tile can be taken when nothing lies on it and its left or right side is open. */
export const isFree = (left: ReadonlySet<number>, tile: number) => left.has(tile) && !left.has(ABOVE[tile]) && (!left.has(LEFT[tile]) || !left.has(RIGHT[tile]));

/** Faces 0 to 35, each on four tiles. Dealt by taking pairs off a full board, so every deal can be cleared. */
export function dealMahjong(): number[] {
  for (;;) {
    const faces = Array<number>(PLACES.length).fill(-1);
    const left = new Set(PLACES.keys());
    const pairs = shuffle(Array.from({ length: 72 }, (_, i) => i % 36));
    for (const face of pairs) {
      const free = [...left].filter((tile) => isFree(left, tile));
      if (free.length < 2) break;
      for (const tile of shuffle(free).slice(0, 2)) {
        faces[tile] = face;
        left.delete(tile);
      }
    }
    if (left.size === 0) return faces;
  }
}

/** Two free tiles that match, or null when the game is stuck. */
export function findPair(faces: readonly number[], left: ReadonlySet<number>): [number, number] | null {
  const free = [...left].filter((tile) => isFree(left, tile));
  for (const a of free) {
    const b = free.find((other) => other !== a && faces[other] === faces[a]);
    if (b !== undefined) return [a, b];
  }
  return null;
}

/** Deals the faces still on the board again, in places where they can all be cleared. Null when there is no such way. */
export function reshuffle(faces: readonly number[], left: ReadonlySet<number>): number[] | null {
  const kinds = [...new Set([...left].map((tile) => faces[tile]))].flatMap((face) => Array<number>([...left].filter((tile) => faces[tile] === face).length / 2).fill(face));
  for (let attempt = 0; attempt < 60; attempt++) {
    const next = [...faces];
    const now = new Set(left);
    for (const face of shuffle(kinds)) {
      const free = shuffle([...now].filter((tile) => isFree(now, tile))).slice(0, 2);
      if (free.length < 2) break;
      for (const tile of free) {
        next[tile] = face;
        now.delete(tile);
      }
    }
    if (now.size === 0) return next;
  }
  return null;
}

// --- Dominoes --------------------------------------------------------------

export type Bone = readonly [number, number];

export interface Dominoes {
  hands: readonly (readonly Bone[])[];
  stock: readonly Bone[];
  /** Bones in line, each turned so that neighbours touch with equal numbers. */
  line: readonly Bone[];
  turn: 0 | 1;
  passes: number;
}

export function dealDominoes(turn: 0 | 1): Dominoes {
  const bones = shuffle(Array.from({ length: 7 }, (_, a) => Array.from({ length: a + 1 }, (_, b): Bone => [a, b])).flat());
  return { hands: [bones.slice(0, 7), bones.slice(7, 14)], stock: bones.slice(14), line: [], turn, passes: 0 };
}

export type End = "left" | "right";

export function endsFor({ line }: Dominoes, [a, b]: Bone): End[] {
  if (line.length === 0) return ["right"];
  const [left, right] = [line[0][0], line[line.length - 1][1]];
  return [...(a === left || b === left ? (["left"] as const) : []), ...(a === right || b === right ? (["right"] as const) : [])];
}

export function playBone(game: Dominoes, bone: Bone, end: End): Dominoes {
  const [a, b] = bone;
  const { line, turn } = game;
  const placed: readonly Bone[] =
    line.length === 0 ? [bone] : end === "left" ? [b === line[0][0] ? bone : [b, a], ...line] : [...line, a === line[line.length - 1][1] ? bone : [b, a]];
  return { ...game, line: placed, hands: game.hands.map((hand, who) => (who === turn ? hand.filter((held) => held !== bone) : hand)), turn: turn === 0 ? 1 : 0, passes: 0 };
}

export const drawBone = (game: Dominoes): Dominoes => ({ ...game, stock: game.stock.slice(1), hands: game.hands.map((hand, who) => (who === game.turn ? [...hand, game.stock[0]] : hand)) });
export const passBone = (game: Dominoes): Dominoes => ({ ...game, turn: game.turn === 0 ? 1 : 0, passes: game.passes + 1 });
export const canPlayAny = (game: Dominoes) => game.hands[game.turn].some((bone) => endsFor(game, bone).length > 0);
export const pipsIn = (hand: readonly Bone[]) => hand.reduce((sum, [a, b]) => sum + a + b, 0);

/** Who wins the round and for how many points; null while it goes on. A blocked round goes to the lighter hand. */
export function dominoResult({ hands, passes }: Dominoes): { winner: 0 | 1 | null; points: number } | null {
  const empty = hands.findIndex((hand) => hand.length === 0);
  if (empty === -1 && passes < 2) return null;
  const [mine, theirs] = hands.map(pipsIn);
  if (empty === -1 && mine === theirs) return { winner: null, points: 0 };
  return { winner: (empty !== -1 ? empty : mine < theirs ? 0 : 1) as 0 | 1, points: Math.abs(mine - theirs) };
}

/** Heavy bones and doubles go first, and it prefers to leave ends it can follow itself. */
export function chooseBone(game: Dominoes): { bone: Bone; end: End } | null {
  const hand = game.hands[game.turn];
  const options = hand.flatMap((bone) => endsFor(game, bone).map((end) => ({ bone, end })));
  const worth = ({ bone, end }: { bone: Bone; end: End }) => {
    const next = playBone(game, bone, end);
    const ends = [next.line[0][0], next.line[next.line.length - 1][1]];
    const follow = hand.filter((held) => held !== bone && held.some((pips) => ends.includes(pips))).length;
    return bone[0] + bone[1] + (bone[0] === bone[1] ? 5 : 0) + follow * 2;
  };
  return options.length === 0 ? null : options.reduce((best, option) => (worth(option) > worth(best) ? option : best));
}

// --- Yacht Dice ------------------------------------------------------------

export const CATEGORIES = ["Ones", "Twos", "Threes", "Fours", "Fives", "Sixes", "Three of a kind", "Four of a kind", "Full house", "Small straight", "Large straight", "Yacht", "Chance"] as const;
export const UPPER = 6;
export const BONUS_AT = 63;
export const BONUS = 35;

export function scoreDice(dice: readonly number[], category: number): number {
  const counts = [1, 2, 3, 4, 5, 6].map((face) => dice.filter((die) => die === face).length);
  const sum = dice.reduce((total, die) => total + die, 0);
  const has = (...faces: number[]) => faces.every((face) => counts[face - 1] > 0);
  if (category < UPPER) return counts[category] * (category + 1);
  switch (CATEGORIES[category]) {
    case "Three of a kind": return Math.max(...counts) >= 3 ? sum : 0;
    case "Four of a kind": return Math.max(...counts) >= 4 ? sum : 0;
    case "Full house": return counts.includes(3) && counts.includes(2) ? 25 : 0;
    case "Small straight": return has(1, 2, 3, 4) || has(2, 3, 4, 5) || has(3, 4, 5, 6) ? 30 : 0;
    case "Large straight": return has(1, 2, 3, 4, 5) || has(2, 3, 4, 5, 6) ? 40 : 0;
    case "Yacht": return counts.includes(5) ? 50 : 0;
    default: return sum;
  }
}

export function totalOf(card: readonly (number | null)[]): { upper: number; bonus: number; total: number } {
  const upper = card.slice(0, UPPER).reduce<number>((sum, score) => sum + (score ?? 0), 0);
  const bonus = upper >= BONUS_AT ? BONUS : 0;
  return { upper, bonus, total: bonus + card.reduce<number>((sum, score) => sum + (score ?? 0), 0) };
}

// --- Gem Swap --------------------------------------------------------------

export const GEM_SIZE = 8;
export const GEM_KINDS = 6;

export interface Gem {
  id: number;
  kind: number;
  /** A cross clears its row and column; a star clears every gem of the kind it is swapped with. */
  power: "" | "cross" | "star";
}

let gemCount = 0;
const newGem = (kind = randomInt(GEM_KINDS), power: Gem["power"] = ""): Gem => ({ id: gemCount++, kind, power });

export type Gems = readonly Gem[];

/** Runs of three or more equal gems. */
export function gemRuns(gems: Gems): number[][] {
  const runs: number[][] = [];
  for (const [step, next] of [[1, GEM_SIZE], [GEM_SIZE, 1]]) {
    for (let lane = 0; lane < GEM_SIZE; lane++) {
      let run: number[] = [];
      for (let i = 0; i < GEM_SIZE; i++) {
        const spot = lane * next + i * step;
        if (run.length > 0 && gems[run[0]].kind === gems[spot].kind && gems[spot].power !== "star" && gems[run[0]].power !== "star") run.push(spot);
        else {
          if (run.length >= 3) runs.push(run);
          run = [spot];
        }
      }
      if (run.length >= 3) runs.push(run);
    }
  }
  return runs;
}

export const areBeside = (a: number, b: number) => Math.abs((a % GEM_SIZE) - (b % GEM_SIZE)) + Math.abs(Math.floor(a / GEM_SIZE) - Math.floor(b / GEM_SIZE)) === 1;
export const swapGems = (gems: Gems, a: number, b: number): Gem[] => gems.map((gem, i) => (i === a ? gems[b] : i === b ? gems[a] : gem));

export function hasGemMove(gems: Gems): boolean {
  return gems.some((gem, a) => gem.power === "star" || [1, GEM_SIZE].some((step) => a + step < gems.length && areBeside(a, a + step) && gemRuns(swapGems(gems, a, a + step)).length > 0));
}

/** A full board with no run ready-made and at least one move. */
export function newGems(): Gem[] {
  for (;;) {
    const gems: Gem[] = [];
    for (let i = 0; i < GEM_SIZE * GEM_SIZE; i++) {
      const banned = [i % GEM_SIZE > 1 && gems[i - 1].kind === gems[i - 2].kind ? gems[i - 1].kind : -1, i >= GEM_SIZE * 2 && gems[i - GEM_SIZE].kind === gems[i - GEM_SIZE * 2].kind ? gems[i - GEM_SIZE].kind : -1];
      gems.push(newGem(pick(Array.from({ length: GEM_KINDS }, (_, kind) => kind).filter((kind) => !banned.includes(kind)))));
    }
    if (hasGemMove(gems)) return gems;
  }
}

/** What a swap would clear: the star's target, or the runs it makes. Empty when the swap does nothing. */
export function clearedBy(gems: Gems, a: number, b: number): { cleared: Set<number>; made: { at: number; gem: Gem }[] } {
  const star = gems[a].power === "star" ? a : gems[b].power === "star" ? b : -1;
  if (star !== -1) {
    const other = gems[star === a ? b : a];
    const cleared = new Set(gems.flatMap((gem, i) => (other.power === "star" || gem.kind === other.kind ? [i] : [])));
    return { cleared: spread(gems, cleared.add(star)), made: [] };
  }
  return matchGems(gems, [a, b]);
}

/** Crosses that are cleared take their row and column with them, which may set off more. */
function spread(gems: Gems, cleared: Set<number>): Set<number> {
  const queue = [...cleared];
  while (queue.length > 0) {
    const spot = queue.pop()!;
    if (gems[spot].power !== "cross") continue;
    for (let i = 0; i < gems.length; i++) {
      if (cleared.has(i) || (i % GEM_SIZE !== spot % GEM_SIZE && Math.floor(i / GEM_SIZE) !== Math.floor(spot / GEM_SIZE))) continue;
      cleared.add(i);
      queue.push(i);
    }
  }
  return cleared;
}

/** Finds the runs on the board. Four in a row leave a cross behind and five a star, where the player moved. */
export function matchGems(gems: Gems, moved: readonly number[] = []): { cleared: Set<number>; made: { at: number; gem: Gem }[] } {
  const runs = gemRuns(gems);
  const cleared = spread(gems, new Set(runs.flat()));
  const made = runs.filter((run) => run.length > 3).map((run) => ({ at: run.find((spot) => moved.includes(spot)) ?? run[1], gem: newGem(gems[run[0]].kind, run.length > 4 ? "star" : "cross") }));
  return { cleared, made };
}

/** Takes the cleared gems away, leaves new ones where they were made, lets the rest fall and fills up from above. */
export function dropGems(gems: Gems, cleared: ReadonlySet<number>, made: readonly { at: number; gem: Gem }[]): Gem[] {
  const kept = gems.map((gem, i) => made.find((item) => item.at === i)?.gem ?? (cleared.has(i) ? null : gem));
  const out = Array<Gem>(gems.length);
  for (let col = 0; col < GEM_SIZE; col++) {
    const column = kept.filter((gem, i): gem is Gem => i % GEM_SIZE === col && gem !== null);
    const full = [...Array.from({ length: GEM_SIZE - column.length }, () => newGem()), ...column];
    full.forEach((gem, row) => (out[row * GEM_SIZE + col] = gem));
  }
  return out;
}
