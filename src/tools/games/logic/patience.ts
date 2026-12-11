/** Rules of Spider and FreeCell. Columns list cards from the bottom up, so the last card is the one in reach. */
import { isRed, rankOf, suitOf, type Card } from "./cards";
import { shuffle } from "./random";

// --- Spider ----------------------------------------------------------------

export interface SpiderCard {
  /** Two packs are in play, so each card also needs its own number. */
  id: number;
  card: Card;
  up: boolean;
}

export interface Spider {
  columns: readonly (readonly SpiderCard[])[];
  stock: readonly SpiderCard[];
  /** Suits of the finished runs. */
  done: readonly number[];
}

const SPIDER_COLUMNS = 10;

export function dealSpider(suits: 1 | 2 | 4): Spider {
  const order = { 1: [0], 2: [0, 1], 4: [0, 1, 2, 3] }[suits];
  const pack = shuffle(Array.from({ length: 104 }, (_, i) => order[Math.floor(i / 13) % suits] * 13 + (i % 13))).map((card, id) => ({ id, card, up: false }));
  const columns = Array.from({ length: SPIDER_COLUMNS }, (_, column) => pack.slice(0, 54).filter((_, i) => i % SPIDER_COLUMNS === column).map((card, i, all) => ({ ...card, up: i === all.length - 1 })));
  return { columns, stock: pack.slice(54), done: [] };
}

/** Cards from `at` to the end when they can be lifted together: one suit, going down by one. */
export function spiderRun({ columns }: Spider, column: number, at: number): readonly SpiderCard[] | null {
  const run = columns[column].slice(at);
  const linked = run.every((card, i) => card.up && (i === 0 || (suitOf(card.card) === suitOf(run[i - 1].card) && rankOf(card.card) === rankOf(run[i - 1].card) - 1)));
  return run.length > 0 && linked ? run : null;
}

/** Takes away a finished king-to-ace run and turns over the card beneath. */
function tidy(game: Spider, column: number): Spider {
  let cards = game.columns[column];
  let { done } = game;
  const start = cards.length - 13;
  if (start >= 0 && rankOf(cards[start].card) === 12 && spiderRun(game, column, start)) {
    done = [...done, suitOf(cards[start].card)];
    cards = cards.slice(0, start);
  }
  cards = cards.map((card, i) => (i === cards.length - 1 ? { ...card, up: true } : card));
  return { ...game, done, columns: game.columns.map((old, i) => (i === column ? cards : old)) };
}

export function moveSpider(game: Spider, from: number, at: number, to: number): Spider | null {
  const run = spiderRun(game, from, at);
  const top = game.columns[to].at(-1);
  if (!run || from === to || (top && rankOf(top.card) !== rankOf(run[0].card) + 1)) return null;
  const columns = game.columns.map((cards, i) => (i === from ? cards.slice(0, at) : i === to ? [...cards, ...run] : cards));
  return tidy(tidy({ ...game, columns }, to), from);
}

/** One card to every column. Not allowed while a column is empty. */
export function dealRow(game: Spider): Spider | null {
  if (game.stock.length === 0 || game.columns.some((cards) => cards.length === 0)) return null;
  const columns = game.columns.map((cards, i) => [...cards, { ...game.stock[i], up: true }]);
  return columns.reduce((now, _, i) => tidy(now, i), { ...game, columns, stock: game.stock.slice(SPIDER_COLUMNS) } as Spider);
}

export const isSpiderWon = ({ done }: Spider) => done.length === 8;

/** Where a run would best go: onto its own suit, then any card that fits, then an empty column. */
export function spiderTarget(game: Spider, from: number, at: number): number | null {
  const run = spiderRun(game, from, at);
  if (!run) return null;
  const fits = game.columns.flatMap((cards, to) => (moveSpider(game, from, at, to) ? [{ to, top: cards.at(-1) }] : []));
  const same = fits.find(({ top }) => top && suitOf(top.card) === suitOf(run[0].card));
  return (same ?? fits.find(({ top }) => top) ?? (at > 0 ? fits[0] : undefined))?.to ?? null;
}

// --- FreeCell --------------------------------------------------------------

export interface FreeCell {
  columns: readonly (readonly Card[])[];
  cells: readonly (Card | null)[];
  /** Cards home, by suit. */
  foundations: readonly number[];
}

export type FreeSpot = { kind: "column"; column: number; at: number } | { kind: "cell"; cell: number };
export type FreeTarget = { kind: "column"; column: number } | { kind: "cell"; cell: number } | { kind: "foundation" };

export function dealFreeCell(deck: readonly Card[]): FreeCell {
  return { columns: Array.from({ length: 8 }, (_, column) => deck.filter((_, i) => i % 8 === column)), cells: [null, null, null, null], foundations: [0, 0, 0, 0] };
}

const follows = (card: Card, on: Card) => isRed(card) !== isRed(on) && rankOf(card) === rankOf(on) - 1;

export function freeCards(game: FreeCell, from: FreeSpot): readonly Card[] | null {
  if (from.kind === "cell") {
    const card = game.cells[from.cell];
    return card === null ? null : [card];
  }
  const run = game.columns[from.column].slice(from.at);
  return run.length > 0 && run.every((card, i) => i === 0 || follows(card, run[i - 1])) ? run : null;
}

/** How many cards can travel together: one more than the free cells, doubled for each other empty column. */
export function carryLimit({ cells, columns }: FreeCell, toEmpty: boolean): number {
  const empty = columns.filter((cards) => cards.length === 0).length - (toEmpty ? 1 : 0);
  return (cells.filter((cell) => cell === null).length + 1) * 2 ** empty;
}

export function moveFree(game: FreeCell, from: FreeSpot, to: FreeTarget): FreeCell | null {
  const cards = freeCards(game, from);
  if (!cards) return null;
  const [first] = cards;
  const columns = game.columns.map((column, i) => (from.kind === "column" && from.column === i ? column.slice(0, from.at) : column));
  const cells = game.cells.map((card, i) => (from.kind === "cell" && from.cell === i ? null : card));
  if (to.kind === "foundation") {
    if (cards.length !== 1 || rankOf(first) !== game.foundations[suitOf(first)]) return null;
    return { columns, cells, foundations: game.foundations.map((count, suit) => (suit === suitOf(first) ? count + 1 : count)) };
  }
  if (to.kind === "cell") {
    if (cards.length !== 1 || game.cells[to.cell] !== null) return null;
    return { ...game, columns, cells: cells.map((card, i) => (i === to.cell ? first : card)) };
  }
  const target = game.columns[to.column];
  if (from.kind === "column" && from.column === to.column) return null;
  if (target.length > 0 && !follows(first, target[target.length - 1])) return null;
  if (cards.length > carryLimit(game, target.length === 0)) return null;
  return { ...game, cells, columns: columns.map((column, i) => (i === to.column ? [...column, ...cards] : column)) };
}

export const isFreeWon = ({ foundations }: FreeCell) => foundations.every((count) => count === 13);

/** Sends home one card that no other card can still need, or returns null. */
export function autoFree(game: FreeCell): FreeCell | null {
  const spots: FreeSpot[] = [...game.columns.map((cards, column): FreeSpot => ({ kind: "column", column, at: cards.length - 1 })), ...game.cells.map((_, cell): FreeSpot => ({ kind: "cell", cell }))];
  for (const spot of spots) {
    const card = freeCards(game, spot)?.[0];
    if (card === undefined) continue;
    const others = game.foundations.filter((_, suit) => isRed(suit * 13) !== isRed(card));
    if (rankOf(card) > 1 && rankOf(card) > Math.min(...others)) continue;
    const moved = moveFree(game, spot, { kind: "foundation" });
    if (moved) return moved;
  }
  return null;
}

/** Best place for a tapped card: home, a column where it fits, an empty column, then a free cell. */
export function freeTarget(game: FreeCell, from: FreeSpot): FreeTarget | null {
  const columns = game.columns.map((cards, column) => ({ cards, to: { kind: "column", column } as const }));
  const options: FreeTarget[] = [
    { kind: "foundation" },
    ...columns.filter(({ cards }) => cards.length > 0).map(({ to }) => to),
    ...(from.kind === "column" && from.at === 0 ? [] : columns.filter(({ cards }) => cards.length === 0).map(({ to }) => to)),
    ...(from.kind === "cell" ? [] : game.cells.map((_, cell) => ({ kind: "cell", cell }) as const)),
  ];
  return options.find((to) => moveFree(game, from, to) !== null) ?? null;
}
