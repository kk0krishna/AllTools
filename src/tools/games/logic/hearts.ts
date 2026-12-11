/** Hearts for four: one person (seat 0) and three computer players. */
import { newDeck, rankOf, suitOf, type Card } from "./cards";

const CLUBS = 3;
const HEARTS = 1;
export const QUEEN_OF_SPADES: Card = 11;
const TWO_OF_CLUBS: Card = CLUBS * 13 + 1;
export const LIMIT = 50;

export interface Hearts {
  hands: readonly (readonly Card[])[];
  /** Cards on the table in the order they were played. */
  trick: readonly { seat: number; card: Card }[];
  turn: number;
  /** Points taken in this hand. */
  taken: readonly number[];
  totals: readonly number[];
  broken: boolean;
  /** Tricks finished in this hand. */
  tricks: number;
  round: number;
}

/** Aces are high here. */
const power = (card: Card) => (rankOf(card) === 0 ? 13 : rankOf(card));
export const pointsOf = (card: Card) => (suitOf(card) === HEARTS ? 1 : card === QUEEN_OF_SPADES ? 13 : 0);

const SUIT_ORDER = [3, 2, 0, 1];
export const sortHand = (hand: readonly Card[]) => [...hand].sort((a, b) => SUIT_ORDER.indexOf(suitOf(a)) - SUIT_ORDER.indexOf(suitOf(b)) || power(a) - power(b));

export function dealHearts(totals: readonly number[] = [0, 0, 0, 0], round = 0): Hearts {
  const deck = newDeck();
  return { hands: [0, 1, 2, 3].map((seat) => sortHand(deck.slice(seat * 13, seat * 13 + 13))), trick: [], turn: -1, taken: [0, 0, 0, 0], totals, broken: false, tricks: 0, round };
}

/** Seats away to pass to: left, right, across, then a hand with no passing. */
export const passTo = (round: number) => [1, 3, 2, 0][round % 4];

/** Three cards a computer would rather not hold: the high spades, then high hearts, then anything high. */
export function choosePass(hand: readonly Card[]): Card[] {
  const spades = hand.filter((card) => suitOf(card) === 0).length;
  const worry = (card: Card) => (card === QUEEN_OF_SPADES ? (spades > 4 ? 5 : 100) : suitOf(card) === 0 && power(card) > 11 ? (spades > 4 ? 4 : 60) : power(card) + (suitOf(card) === HEARTS ? 8 : 0));
  return [...hand].sort((a, b) => worry(b) - worry(a)).slice(0, 3);
}

/** Swaps the passed cards and gives the lead to whoever holds the two of clubs. */
export function startHand(game: Hearts, mine: readonly Card[]): Hearts {
  const away = passTo(game.round);
  let { hands } = game;
  if (away > 0) {
    const passed = hands.map((hand, seat) => (seat === 0 ? mine : choosePass(hand)));
    hands = hands.map((hand, seat) => sortHand([...hand.filter((card) => !passed[seat].includes(card)), ...passed[(seat + 4 - away) % 4]]));
  }
  return { ...game, hands, turn: hands.findIndex((hand) => hand.includes(TWO_OF_CLUBS)) };
}

export function legalCards({ hands, trick, turn, broken, tricks }: Hearts): Card[] {
  const hand = hands[turn];
  if (tricks === 0 && trick.length === 0) return [TWO_OF_CLUBS];
  if (trick.length === 0) {
    const plain = hand.filter((card) => suitOf(card) !== HEARTS);
    return broken || plain.length === 0 ? [...hand] : plain;
  }
  const follow = hand.filter((card) => suitOf(card) === suitOf(trick[0].card));
  if (follow.length > 0) return follow;
  // No points on the first trick, unless there is nothing else.
  const clean = tricks === 0 ? hand.filter((card) => pointsOf(card) === 0) : hand;
  return [...(clean.length > 0 ? clean : hand)];
}

export const winnerOfTrick = (trick: Hearts["trick"]) => trick.filter(({ card }) => suitOf(card) === suitOf(trick[0].card)).reduce((best, play) => (power(play.card) > power(best.card) ? play : best)).seat;

/** Puts a card on the table. The trick stays there until `clearTrick`. */
export const playCard = (game: Hearts, card: Card): Hearts => ({
  ...game,
  hands: game.hands.map((hand, seat) => (seat === game.turn ? hand.filter((held) => held !== card) : hand)),
  trick: [...game.trick, { seat: game.turn, card }],
  turn: (game.turn + 1) % 4,
  broken: game.broken || suitOf(card) === HEARTS,
});

/** Gives the full trick to its winner, and scores the hand after the thirteenth. */
export function clearTrick(game: Hearts): Hearts {
  const winner = winnerOfTrick(game.trick);
  const points = game.trick.reduce((sum, { card }) => sum + pointsOf(card), 0);
  const taken = game.taken.map((count, seat) => (seat === winner ? count + points : count));
  const tricks = game.tricks + 1;
  if (tricks < 13) return { ...game, trick: [], taken, tricks, turn: winner };
  // All twenty-six points at once count against everybody else.
  const moon = taken.indexOf(26);
  const scored = moon === -1 ? taken : taken.map((_, seat) => (seat === moon ? 0 : 26));
  return { ...game, trick: [], taken: scored, tricks, turn: -1, totals: game.totals.map((total, seat) => total + scored[seat]) };
}

export const isOver = ({ totals, tricks }: Hearts) => tricks === 13 && totals.some((total) => total >= LIMIT);

/** A cautious player: stays under when it can, and gets rid of the worst card when it cannot follow. */
export function chooseHeartsCard(game: Hearts): Card {
  const options = legalCards(game);
  const low = (cards: readonly Card[]) => cards.reduce((best, card) => (power(card) < power(best) ? card : best));
  const high = (cards: readonly Card[]) => cards.reduce((best, card) => (power(card) > power(best) ? card : best));
  const { trick } = game;
  if (trick.length === 0) {
    const safe = options.filter((card) => !(suitOf(card) === 0 && power(card) >= 11));
    return low(safe.length > 0 ? safe : options);
  }
  const lead = suitOf(trick[0].card);
  if (suitOf(options[0]) !== lead) {
    if (options.includes(QUEEN_OF_SPADES)) return QUEEN_OF_SPADES;
    const hearts = options.filter((card) => suitOf(card) === HEARTS);
    return high(hearts.length > 0 ? hearts : options);
  }
  const top = Math.max(...trick.filter(({ card }) => suitOf(card) === lead).map(({ card }) => power(card)));
  const under = options.filter((card) => power(card) < top);
  if (under.includes(QUEEN_OF_SPADES)) return QUEEN_OF_SPADES;
  if (under.length > 0) return high(under);
  const points = trick.reduce((sum, { card }) => sum + pointsOf(card), 0);
  const rest = options.filter((card) => card !== QUEEN_OF_SPADES);
  // Last to play into a clean trick: win it with the biggest card.
  return trick.length === 3 && points === 0 ? high(rest.length > 0 ? rest : options) : low(rest.length > 0 ? rest : options);
}
