/** Backgammon rules and a computer player. Each side counts its own points 0 to 23, where 0 is one step from bearing off. */

export type Side = 0 | 1;

export interface Backgammon {
  /** Checkers of each side on its own points. */
  points: readonly (readonly number[])[];
  bar: readonly [number, number];
  off: readonly [number, number];
  turn: Side;
}

/** One checker moved by one die. `from` 24 is the bar; a `to` below 0 is borne off. */
export interface Step {
  from: number;
  die: number;
}

export const BAR = 24;
const CHECKERS = 15;
/** The same point as the other side counts it. */
export const across = (point: number) => 23 - point;

export function newBackgammon(turn: Side): Backgammon {
  const side = Array<number>(24).fill(0);
  side[23] = 2;
  side[12] = 5;
  side[7] = 3;
  side[5] = 5;
  return { points: [side, [...side]], bar: [0, 0], off: [0, 0], turn };
}

export const winnerOf = ({ off }: Backgammon): Side | null => (off[0] === CHECKERS ? 0 : off[1] === CHECKERS ? 1 : null);

export function canStep(game: Backgammon, { from, die }: Step): boolean {
  const { turn } = game;
  const mine = game.points[turn];
  if (game.bar[turn] > 0 ? from !== BAR : from === BAR || !mine[from]) return false;
  const to = from - die;
  if (to >= 0) return game.points[1 - turn][across(to)] <= 1;
  // Bearing off: everyone home, and a die that is too big only moves the rearmost checker.
  if (game.bar[turn] > 0 || mine.slice(6).some(Boolean)) return false;
  return to === -1 || !mine.slice(from + 1, 6).some(Boolean);
}

const add = (pair: readonly [number, number], side: Side, count: number): [number, number] => [pair[0] + (side === 0 ? count : 0), pair[1] + (side === 1 ? count : 0)];

export function takeStep(game: Backgammon, { from, die }: Step): Backgammon {
  const { turn } = game;
  const other = (1 - turn) as Side;
  const points = game.points.map((side) => [...side]);
  let { bar, off } = game;
  if (from === BAR) bar = add(bar, turn, -1);
  else points[turn][from]--;
  const to = from - die;
  if (to < 0) off = add(off, turn, 1);
  else {
    points[turn][to]++;
    if (points[other][across(to)] === 1) {
      points[other][across(to)] = 0;
      bar = add(bar, other, 1);
    }
  }
  return { ...game, points, bar, off };
}

/** Every way to play the dice, using as many as the rules demand. */
export function allPlays(game: Backgammon, dice: readonly number[]): Step[][] {
  const plays: Step[][] = [];
  const seen = new Set<string>();
  const explore = (now: Backgammon, left: readonly number[], done: Step[]) => {
    const key = JSON.stringify([now.points[now.turn], now.bar, left]);
    let moved = false;
    if (seen.has(key) && done.length > 1) return;
    seen.add(key);
    for (const die of new Set(left)) {
      for (let from = BAR; from >= 0; from--) {
        const step = { from, die };
        if (!canStep(now, step)) continue;
        moved = true;
        const rest = [...left];
        rest.splice(rest.indexOf(die), 1);
        explore(takeStep(now, step), rest, [...done, step]);
      }
    }
    if (!moved) plays.push(done);
  };
  explore(game, dice, []);
  const most = Math.max(...plays.map((play) => play.length));
  const full = plays.filter((play) => play.length === most && most > 0);
  // When only one die can be played, it must be the larger one if that is possible.
  if (most !== 1 || dice.length !== 2) return full;
  const larger = full.filter(([step]) => step.die === Math.max(...dice));
  return larger.length > 0 ? larger : full;
}

/** Steps that can come next, given what has been played so far this turn. */
export function nextSteps(game: Backgammon, dice: readonly number[]): Step[] {
  const firsts = allPlays(game, dice).map(([first]) => first);
  return firsts.filter((step, at) => firsts.findIndex((other) => other.from === step.from && other.die === step.die) === at);
}

const pips = ({ points, bar }: Backgammon, side: Side) => points[side].reduce((sum, count, point) => sum + count * (point + 1), 0) + bar[side] * 25;

/** Higher is better for `me`: the race, safe points, few lone checkers within reach, and the other side on the bar. */
function worth(game: Backgammon, me: Side): number {
  const other = (1 - me) as Side;
  let score = (pips(game, other) - pips(game, me)) * 0.6 + game.off[me] * 6 - game.off[other] * 6 + game.bar[other] * 14 - game.bar[me] * 14;
  const enemy = game.points[other];
  game.points[me].forEach((count, point) => {
    if (count >= 2) score += point < 6 ? 6 : point < 12 ? 4 : 1;
    if (count > 4) score -= (count - 4) * 1.5;
    if (count !== 1) return;
    // Enemy checkers that could hit this one with a single roll.
    let shots = game.bar[other] > 0 && across(point) >= 18 ? 2 : 0;
    for (let away = 1; away <= 11; away++) if (enemy[across(point) + away]) shots += away <= 6 ? 2 : 0.7;
    score -= shots * (1 + (24 - point) / 10);
  });
  return score;
}

/** The whole turn for the side to move. `careless` adds noise, for an easier opponent. */
export function choosePlay(game: Backgammon, dice: readonly number[], careless: boolean): Step[] {
  const plays = allPlays(game, dice);
  if (plays.length === 0) return [];
  const scored = plays.map((play) => ({ play, value: worth(play.reduce(takeStep, game), game.turn) + (careless ? Math.random() * 24 : 0) }));
  return scored.reduce((best, option) => (option.value > best.value ? option : best)).play;
}

export const rollDice = (): number[] => {
  const [a, b] = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
  return a === b ? [a, a, a, a] : [a, b];
};

export const pipCount = pips;
