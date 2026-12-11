/**
 * Computer player for the games that run on the narabe rules engine.
 * The engine owns every rule; this only scores positions and picks a move.
 */
import {
  canPass,
  createGame,
  legalPoints,
  movePiece,
  passTurn,
  pieceMoves,
  playMove,
  turnChoices,
  type GameState,
  type Point,
  type RuleVariant,
  type Stone,
} from "@johnmorrisdotca/narabe";
import { pick } from "./random";

/** A stone placed or removed at `to`, or a piece moved there from `from`. */
export interface Action {
  to: Point;
  from?: Point;
}

/** 1 easy, 2 medium, 3 hard. */
export type Level = 1 | 2 | 3;

const WIN = 1_000_000;
const other = (stone: Stone): Stone => (stone === "black" ? "white" : "black");

export const newGame = (variant: RuleVariant, size?: number) => createGame(size ? { variant, size } : { variant });

export function actionsOf(state: GameState): Action[] {
  const choices = turnChoices(state);
  if (choices?.kind !== "move") return legalPoints(state).map((to) => ({ to }));
  return choices.pieces.flatMap((from) => pieceMoves(state, from).map((to) => ({ from, to })));
}

/** Plays the action, then passes for a side that has nowhere to play (Reversi). Go passes are the player's own choice. */
export function act(state: GameState, { from, to }: Action): GameState {
  const next = from ? movePiece(state, from, to) : playMove(state, to);
  const choices = turnChoices(next);
  return choices?.count === 0 && canPass(next) ? passTurn(next) : next;
}

// --- Scoring ---------------------------------------------------------------

type Score = (state: GameState, me: Stone) => number;

/** Counts open lines of four: more of one colour with none of the other is worth more. */
const scoreFour: Score = ({ board, settings: { size } }, me) => {
  let score = 0;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const endCol = col + dc * 3;
        if (row + dr * 3 >= size || endCol < 0 || endCol >= size) continue;
        let mine = 0;
        let theirs = 0;
        for (let i = 0; i < 4; i++) {
          const cell = board[(row + dr * i) * size + col + dc * i];
          if (cell === me) mine++;
          else if (cell !== null) theirs++;
        }
        if (theirs === 0) score += mine ** 3;
        if (mine === 0) score -= theirs ** 3;
      }
    }
  }
  return score;
};

const REVERSI_WEIGHTS = [
  [100, -20, 10, 5],
  [-20, -50, -2, -2],
  [10, -2, 1, 1],
  [5, -2, 1, 1],
];

const ENDGAME_SQUARES = 12;

const scoreReversi: Score = (state, me) => {
  const { board, toPlay, settings: { size } } = state;
  // Near the end only the count matters; before that, good squares and having moves to choose from.
  const counting = board.filter((cell) => cell === null).length <= ENDGAME_SQUARES;
  const fold = (at: number) => Math.min(at, size - 1 - at);
  const weightOf = (index: number) => (counting ? 10 : REVERSI_WEIGHTS[fold(Math.floor(index / size))][fold(index % size)]);
  const squares = board.reduce((sum, cell, index) => (cell === null ? sum : sum + (cell === me ? 1 : -1) * weightOf(index)), 0);
  const moves = turnChoices(state)?.count ?? 0;
  return squares + (counting ? 0 : (toPlay === me ? moves : -moves) * 4);
};

const scoreMorris: Score = (state, me) => {
  const count = (stone: Stone) => state.board.filter((cell) => cell === stone).length;
  const taken = (stone: Stone) => state.captures[stone];
  const moves = turnChoices(state)?.count ?? 0;
  return (
    (count(me) - count(other(me))) * 20 +
    (taken(me) - taken(other(me))) * 60 +
    (state.pendingRemoval ? (state.toPlay === me ? 50 : -50) : 0) +
    (state.toPlay === me ? moves : -moves) * 0.5
  );
};

const HEX_STEPS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, -1], [-1, 1]];

/** Stones `stone` still needs to join its two edges, by shortest path. */
function hexDistance({ board, settings: { size } }: GameState, stone: Stone): number {
  const costOf = (index: number) => (board[index] === stone ? 0 : board[index] === null ? 1 : Infinity);
  const along = (index: number) => (stone === "black" ? Math.floor(index / size) : index % size);
  const distance = board.map((_, index) => (along(index) === 0 ? costOf(index) : Infinity));
  const queue = distance.flatMap((cost, index) => (cost < Infinity ? [index] : []));
  while (queue.length > 0) {
    const index = queue.shift()!;
    for (const [dr, dc] of HEX_STEPS) {
      const row = Math.floor(index / size) + dr;
      const col = (index % size) + dc;
      if (row < 0 || row >= size || col < 0 || col >= size) continue;
      const next = row * size + col;
      const cost = distance[index] + costOf(next);
      if (cost >= distance[next]) continue;
      distance[next] = cost;
      queue.push(next);
    }
  }
  return Math.min(...distance.filter((_, index) => along(index) === size - 1));
}

const scoreHex: Score = (state, me) => {
  const middle = (state.settings.size - 1) / 2;
  const last = state.moves[state.moves.length - 1];
  // Between equal moves, prefer the one nearer the middle.
  const spread = last ? Math.abs(last.row - middle) + Math.abs(last.col - middle) : 0;
  return hexDistance(state, other(me)) * 10 - hexDistance(state, me) * 9 - (last?.stone === me ? spread : -spread) * 0.1;
};

const SEARCHED: Partial<Record<RuleVariant, { score: Score; depth: readonly [number, number, number] }>> = {
  tictactoe: { score: () => 0, depth: [1, 2, 9] },
  dropFour: { score: scoreFour, depth: [1, 3, 5] },
  reversi: { score: scoreReversi, depth: [1, 2, 4] },
  nineMensMorris: { score: scoreMorris, depth: [1, 2, 3] },
  hex: { score: scoreHex, depth: [1, 1, 1] },
};

function search(state: GameState, depth: number, alpha: number, beta: number, me: Stone, score: Score): number {
  if (state.status === "draw") return 0;
  // A quicker win, and a slower loss, scores better.
  if (state.status === "won") return state.winner === me ? WIN + depth : -WIN - depth;
  if (depth === 0) return score(state, me);
  const mine = state.toPlay === me;
  let best = mine ? -Infinity : Infinity;
  for (const action of actionsOf(state)) {
    const value = search(act(state, action), depth - 1, alpha, beta, me, score);
    best = mine ? Math.max(best, value) : Math.min(best, value);
    if (mine) alpha = Math.max(alpha, best);
    else beta = Math.min(beta, best);
    if (alpha >= beta) break;
  }
  return best;
}

// --- Gomoku ----------------------------------------------------------------

/** Worth of a line by stones in it and open ends, for the side placing the stone. */
function lineWorth(length: number, openEnds: number): number {
  if (length >= 5) return 100_000;
  if (openEnds === 0) return 0;
  return [0, 1, 10, 100, 1_000][length] * (openEnds === 2 ? 5 : 1);
}

function gomokuWorth({ board, settings: { size } }: GameState, { row, col }: Point, stone: Stone): number {
  let worth = 0;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    let length = 1;
    let openEnds = 0;
    for (const way of [1, -1]) {
      let r = row + dr * way;
      let c = col + dc * way;
      const inside = () => r >= 0 && r < size && c >= 0 && c < size;
      while (inside() && board[r * size + c] === stone) {
        length++;
        r += dr * way;
        c += dc * way;
      }
      if (inside() && board[r * size + c] === null) openEnds++;
    }
    worth += lineWorth(length, openEnds);
  }
  return worth;
}

/** Scores each empty crossing by what it builds for us and what it denies the other side. */
function chooseGomoku(state: GameState, level: Level): Action {
  const middle = (state.settings.size - 1) / 2;
  const scored = legalPoints(state)
    .map((to) => {
      const attack = gomokuWorth(state, to, state.toPlay);
      const defend = gomokuWorth(state, to, other(state.toPlay));
      const spread = Math.abs(to.row - middle) + Math.abs(to.col - middle);
      return { to, worth: attack * 1.1 + defend * (level === 1 ? 0.3 : 1) - spread * 0.1 };
    })
    .sort((a, b) => b.worth - a.worth);
  return level === 3 ? scored[0] : pick(scored.slice(0, level === 2 ? 2 : 4).filter(({ worth }) => worth * 3 >= scored[0].worth || worth < 50));
}

// --- Choosing --------------------------------------------------------------

/** Chance that each level plays a random move instead of its best one. */
const SLIP = { 1: 0.35, 2: 0.08, 3: 0 } as const;

export function chooseAction(state: GameState, level: Level): Action {
  const actions = actionsOf(state);
  const plan = SEARCHED[state.settings.variant];
  if (!plan) return chooseGomoku(state, level);
  if (Math.random() < SLIP[level]) return pick(actions);
  // An empty small board has many equal first moves; take one at once instead of searching them all.
  if (state.moves.length === 0) return pick(actions);
  const me = state.toPlay;
  const scored = actions.map((action) => ({
    action,
    value: search(act(state, action), plan.depth[level - 1] - 1, -Infinity, Infinity, me, plan.score),
  }));
  const best = Math.max(...scored.map(({ value }) => value));
  return pick(scored.filter(({ value }) => value === best)).action;
}
