/** Playing cards and the rules of Klondike, Blackjack and Crazy Eights. A card is 0 to 51: suit times 13 plus rank. */
import { shuffle } from "./random";

export type Card = number;

export const SUITS = ["♠", "♥", "♦", "♣"] as const;
export const SUIT_NAMES = ["spades", "hearts", "diamonds", "clubs"] as const;
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
const RANK_NAMES = ["Ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "Jack", "Queen", "King"] as const;

export const suitOf = (card: Card) => Math.floor(card / 13);
/** 0 for an ace up to 12 for a king. */
export const rankOf = (card: Card) => card % 13;
export const isRed = (card: Card) => suitOf(card) === 1 || suitOf(card) === 2;
export const rankText = (card: Card) => RANKS[rankOf(card)];
export const cardName = (card: Card) => `${RANK_NAMES[rankOf(card)]} of ${SUIT_NAMES[suitOf(card)]}`;
export const newDeck = (): Card[] => shuffle(Array.from({ length: 52 }, (_, card) => card));

// --- Klondike --------------------------------------------------------------

export interface Column {
  down: readonly Card[];
  up: readonly Card[];
}

export interface Klondike {
  stock: readonly Card[];
  waste: readonly Card[];
  /** Cards on each foundation, by suit. */
  foundations: readonly number[];
  columns: readonly Column[];
}

/** Where a card is picked up: the waste, a foundation, or a column from a card onwards. */
export type Pile = { kind: "waste" } | { kind: "foundation"; suit: number } | { kind: "column"; column: number; at: number };
export type Target = { kind: "foundation" } | { kind: "column"; column: number };

export function dealKlondike(deck = newDeck()): Klondike {
  let from = 0;
  const columns = Array.from({ length: 7 }, (_, size) => {
    const cards = deck.slice(from, from + size + 1);
    from += size + 1;
    return { down: cards.slice(0, -1), up: cards.slice(-1) };
  });
  return { stock: deck.slice(from), waste: [], foundations: [0, 0, 0, 0], columns };
}

/** Turns over `count` cards, or puts the waste back when the stock is empty. The last card of each pile is on top. */
export function drawStock(state: Klondike, count: number): Klondike {
  if (state.stock.length === 0) {
    return state.waste.length === 0 ? state : { ...state, stock: [...state.waste].reverse(), waste: [] };
  }
  const turned = state.stock.slice(-count).reverse();
  return { ...state, stock: state.stock.slice(0, -count), waste: [...state.waste, ...turned] };
}

export function cardsAt(state: Klondike, pile: Pile): readonly Card[] {
  if (pile.kind === "waste") return state.waste.slice(-1);
  if (pile.kind === "foundation") return state.foundations[pile.suit] > 0 ? [pile.suit * 13 + state.foundations[pile.suit] - 1] : [];
  return state.columns[pile.column].up.slice(pile.at);
}

function accepts(state: Klondike, cards: readonly Card[], target: Target): boolean {
  if (cards.length === 0) return false;
  const [first] = cards;
  if (target.kind === "foundation") return cards.length === 1 && rankOf(first) === state.foundations[suitOf(first)];
  const { up, down } = state.columns[target.column];
  if (up.length === 0) return down.length === 0 && rankOf(first) === 12;
  const top = up[up.length - 1];
  return isRed(top) !== isRed(first) && rankOf(top) === rankOf(first) + 1;
}

/** Moves the cards, or returns null when the rules do not allow it. */
export function moveCards(state: Klondike, from: Pile, to: Target): Klondike | null {
  const cards = cardsAt(state, from);
  if (!accepts(state, cards, to)) return null;
  if (from.kind === "foundation" && to.kind === "foundation") return null;
  if (from.kind === "column" && to.kind === "column" && from.column === to.column) return null;
  const foundations = [...state.foundations];
  if (from.kind === "foundation") foundations[from.suit]--;
  if (to.kind === "foundation") foundations[suitOf(cards[0])]++;
  const columns = state.columns.map((column, index) => {
    if (to.kind === "column" && to.column === index) return { ...column, up: [...column.up, ...cards] };
    if (from.kind !== "column" || from.column !== index) return column;
    const up = column.up.slice(0, from.at);
    // The face-down card that is now on top turns over.
    return up.length === 0 && column.down.length > 0 ? { down: column.down.slice(0, -1), up: column.down.slice(-1) } : { ...column, up };
  });
  return { ...state, waste: from.kind === "waste" ? state.waste.slice(0, -1) : state.waste, foundations, columns };
}

/** Best place for a tapped card: home, then a column it fits. A king already at the bottom of its column stays put. */
export function klondikeTarget(state: Klondike, from: Pile): Target | null {
  const columns = state.columns.map((own, column) => ({ own, to: { kind: "column", column } as const }));
  const settled = from.kind === "column" && from.at === 0 && state.columns[from.column].down.length === 0;
  const options: Target[] = [{ kind: "foundation" }, ...columns.filter(({ own }) => own.up.length > 0).map(({ to }) => to), ...(settled ? [] : columns.filter(({ own }) => own.up.length === 0).map(({ to }) => to))];
  return options.find((to) => moveCards(state, from, to) !== null) ?? null;
}

export const isKlondikeWon = ({ foundations }: Klondike) => foundations.every((count) => count === 13);

/** Every card is face up and no card is left to draw, so the rest can be played automatically. */
export const canFinish = (state: Klondike) =>
  !isKlondikeWon(state) && state.stock.length + state.waste.length === 0 && state.columns.every((column) => column.down.length === 0);

/** One automatic move to a foundation, or null when there is none. */
export function finishStep(state: Klondike): Klondike | null {
  for (let column = 0; column < 7; column++) {
    const moved = moveCards(state, { kind: "column", column, at: state.columns[column].up.length - 1 }, { kind: "foundation" });
    if (moved) return moved;
  }
  return null;
}

// --- Blackjack -------------------------------------------------------------

/** Best total of a hand, and whether an ace in it still counts as 11. */
export function handValue(cards: readonly Card[]): { total: number; soft: boolean } {
  const hard = cards.reduce((sum, card) => sum + Math.min(rankOf(card) + 1, 10), 0);
  const soft = cards.some((card) => rankOf(card) === 0) && hard + 10 <= 21;
  return { total: soft ? hard + 10 : hard, soft };
}

export const isBlackjack = (cards: readonly Card[]) => cards.length === 2 && handValue(cards).total === 21;

export type BlackjackResult = "blackjack" | "win" | "push" | "lose";

export function settleBlackjack(player: readonly Card[], dealer: readonly Card[]): BlackjackResult {
  const mine = handValue(player).total;
  const theirs = handValue(dealer).total;
  if (mine > 21) return "lose";
  if (isBlackjack(player)) return isBlackjack(dealer) ? "push" : "blackjack";
  if (isBlackjack(dealer)) return "lose";
  if (theirs > 21 || mine > theirs) return "win";
  return mine === theirs ? "push" : "lose";
}

/** Chips handed back, counting the bet itself. */
export function payout(result: BlackjackResult, bet: number): number {
  return { blackjack: bet + Math.floor(bet * 1.5), win: bet * 2, push: bet, lose: 0 }[result];
}

// --- Crazy Eights ----------------------------------------------------------

export const isEight = (card: Card) => rankOf(card) === 7;

/** `suit` is the suit to follow, which an eight can change. */
export const canPlay = (card: Card, top: Card, suit: number) => isEight(card) || suitOf(card) === suit || rankOf(card) === rankOf(top);

export function favouriteSuit(hand: readonly Card[]): number {
  const counts = SUITS.map((_, suit) => hand.filter((card) => suitOf(card) === suit && !isEight(card)).length);
  return counts.indexOf(Math.max(...counts));
}

/** The computer keeps its eights until it needs one, and otherwise plays from its longest suit. */
export function chooseEightsCard(hand: readonly Card[], top: Card, suit: number): Card | null {
  const playable = hand.filter((card) => canPlay(card, top, suit));
  const plain = playable.filter((card) => !isEight(card));
  const favourite = favouriteSuit(hand);
  return plain.find((card) => suitOf(card) === favourite) ?? plain[0] ?? playable[0] ?? null;
}
