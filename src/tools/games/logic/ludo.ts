/** Ludo for two to four colours, and the board of Snakes and Ladders. */

export const COLOURS = ["Red", "Green", "Yellow", "Blue"] as const;
export type Colour = 0 | 1 | 2 | 3;

/** Steps from the start: -1 is in the yard, 0-50 on the shared track, 51-55 in the home lane, 56 is home. */
export type Progress = number;
export const HOME = 56;
const LANE = 51;

export interface Ludo {
  tokens: readonly (readonly Progress[])[];
  /** Colours taking part, in order of play. */
  playing: readonly Colour[];
  turn: Colour;
  sixes: number;
  winner: Colour | null;
}

type Spot = readonly [x: number, y: number];
const line = (x: number, y: number, dx: number, dy: number, count: number): Spot[] => Array.from({ length: count }, (_, i) => [x + dx * i, y + dy * i]);

/** The 52 shared squares on a 15 by 15 board, from Red's start, clockwise. */
export const TRACK: readonly Spot[] = [
  ...line(1, 6, 1, 0, 5), ...line(6, 5, 0, -1, 6), [7, 0], ...line(8, 0, 0, 1, 6), ...line(9, 6, 1, 0, 6), [14, 7],
  ...line(14, 8, -1, 0, 6), ...line(8, 9, 0, 1, 6), [7, 14], ...line(6, 14, 0, -1, 6), ...line(5, 8, -1, 0, 6), [0, 7], [0, 6],
];
export const LANES: readonly (readonly Spot[])[] = [line(1, 7, 1, 0, 5), line(7, 1, 0, 1, 5), line(13, 7, -1, 0, 5), line(7, 13, 0, -1, 5)];
export const STARTS = [0, 13, 26, 39];
/** Squares where a token cannot be captured: the four starts and the star eight steps after each. */
export const SAFE: ReadonlySet<number> = new Set(STARTS.flatMap((start) => [start, (start + 8) % 52]));

export const squareOf = (colour: Colour, progress: Progress) => (progress >= 0 && progress < LANE ? (STARTS[colour] + progress) % 52 : null);

export const newLudo = (playing: readonly Colour[]): Ludo => ({ tokens: COLOURS.map(() => [-1, -1, -1, -1]), playing, turn: playing[0], sixes: 0, winner: null });

/** Tokens of the colour to move that may use this roll. */
export function movable({ tokens, turn, winner }: Ludo, roll: number): number[] {
  if (winner !== null) return [];
  return tokens[turn].flatMap((progress, index) => (progress === -1 ? roll === 6 : progress !== HOME && progress + roll <= HOME) ? [index] : []);
}

const nextTurn = ({ playing, turn }: Ludo) => playing[(playing.indexOf(turn) + 1) % playing.length];

export const passTurn = (game: Ludo): Ludo => ({ ...game, turn: nextTurn(game), sixes: 0 });

export function moveToken(game: Ludo, index: number, roll: number): { game: Ludo; captured: boolean } {
  const { turn } = game;
  const from = game.tokens[turn][index];
  const to = from === -1 ? 0 : from + roll;
  const square = squareOf(turn, to);
  let captured = false;
  const tokens = game.tokens.map((own, colour) =>
    colour === turn
      ? own.map((progress, at) => (at === index ? to : progress))
      : own.map((progress) => {
          if (square === null || SAFE.has(square) || squareOf(colour as Colour, progress) !== square) return progress;
          captured = true;
          return -1;
        }),
  );
  const winner = tokens[turn].every((progress) => progress === HOME) ? turn : null;
  const sixes = roll === 6 ? game.sixes + 1 : 0;
  // A six, a capture or a token home earns another roll, but a third six in a row ends the turn.
  const again = winner === null && (roll === 6 || captured || to === HOME) && sixes < 3;
  return { captured, game: { ...game, tokens, winner, turn: again ? turn : nextTurn(game), sixes: again ? sixes : 0 } };
}

/** The computer captures first, then gets home, leaves the yard, and otherwise keeps its tokens out of reach. */
export function chooseToken(game: Ludo, roll: number): number {
  const { turn, tokens } = game;
  const danger = (progress: Progress) => {
    const square = squareOf(turn, progress);
    if (square === null || SAFE.has(square)) return 0;
    const near = game.playing.filter((colour) => colour !== turn).flatMap((colour) => tokens[colour].map((other) => squareOf(colour, other))).filter((other) => other !== null && (square - other + 52) % 52 > 0 && (square - other + 52) % 52 <= 6);
    return near.length * (10 + progress / 4);
  };
  const worth = (index: number) => {
    const from = tokens[turn][index];
    const to = from === -1 ? 0 : from + roll;
    const { captured } = moveToken(game, index, roll);
    return (captured ? 60 : 0) + (to === HOME ? 45 : 0) + (from === -1 ? 30 : 0) + (to >= LANE && from < LANE ? 20 : 0) + danger(from) - danger(to) + to / 10;
  };
  return movable(game, roll).reduce((best, index) => (worth(index) > worth(best) ? index : best));
}

// --- Snakes and Ladders ----------------------------------------------------

/** Square you land on, and where it takes you. Up is a ladder, down a snake. */
export const JUMPS: Readonly<Record<number, number>> = { 4: 25, 9: 31, 20: 42, 28: 76, 40: 59, 51: 67, 63: 81, 71: 91, 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78 };

/** Where a roll leads: the square landed on, then the far end of any snake or ladder. Past 100 you stay put. */
export function walk(from: number, roll: number): { landed: number; to: number } {
  const landed = from + roll > 100 ? from : from + roll;
  return { landed, to: JUMPS[landed] ?? landed };
}
