"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, useDelayed, useGameKeys, useGridNav, type GameProps } from "../kit";
import { canPlay, chooseEightsCard, favouriteSuit, isEight, newDeck, SUIT_NAMES, SUITS, suitOf, type Card } from "../logic/cards";
import { shuffle } from "../logic/random";
import { PlayingCard } from "./card";

const HAND = 7;
type Side = "you" | "computer";

interface Round {
  hands: Record<Side, readonly Card[]>;
  stock: readonly Card[];
  /** Played cards, the top one last. */
  pile: readonly Card[];
  suit: number;
  turn: Side;
  /** You have drawn this turn and may play that card or pass. */
  drew: boolean;
  /** Turns in a row in which nobody could play or draw. */
  stuck: number;
  news: string;
}

function deal(): Round {
  const deck = newDeck();
  const at = deck.findIndex((card, index) => index >= HAND * 2 && !isEight(card));
  const top = deck[at];
  return {
    hands: { you: deck.slice(0, HAND), computer: deck.slice(HAND, HAND * 2) },
    stock: deck.slice(HAND * 2).filter((card) => card !== top),
    pile: [top],
    suit: suitOf(top),
    turn: "you",
    drew: false,
    stuck: 0,
    news: "",
  };
}

const other = (side: Side): Side => (side === "you" ? "computer" : "you");

export default function CrazyEights({}: GameProps) {
  const [round, setRound] = useState(deal);
  const [steps, setSteps] = useState(0);
  const [asking, setAsking] = useState<Card | null>(null);
  const [wins, setWins] = useState({ you: 0, computer: 0 });
  const { hands, pile, suit, turn, stock } = round;
  const top = pile[pile.length - 1];
  const { cell } = useGridNav(Math.max(hands.you.length, 1), Math.max(hands.you.length, 1));

  const blocked = round.stuck >= 2;
  const winner: Side | "draw" | null =
    hands.you.length === 0 ? "you" : hands.computer.length === 0 ? "computer" : !blocked ? null : hands.you.length === hands.computer.length ? "draw" : hands.you.length < hands.computer.length ? "you" : "computer";
  const yours = turn === "you" && !winner;
  const canPlayAny = hands.you.some((card) => canPlay(card, top, suit));

  const update = (next: Round) => {
    setRound(next);
    setSteps(steps + 1);
    setAsking(null);
  };

  const put = (side: Side, card: Card, nextSuit: number) => {
    const hand = hands[side].filter((held) => held !== card);
    if (hand.length === 0) setWins((old) => ({ ...old, [side]: old[side] + 1 }));
    const who = side === "you" ? "You" : "The computer";
    update({
      ...round,
      hands: { ...hands, [side]: hand },
      pile: [...pile, card],
      suit: nextSuit,
      turn: other(side),
      drew: false,
      stuck: 0,
      news: isEight(card) ? `${who} chose ${SUIT_NAMES[nextSuit]}. ` : "",
    });
  };

  /** Takes a card, turning the played pile over when the stock is empty. */
  const take = (side: Side): Round | null => {
    const from = stock.length > 0 ? stock : shuffle(pile.slice(0, -1));
    if (from.length === 0) return null;
    return { ...round, hands: { ...hands, [side]: [...hands[side], from[0]] }, stock: from.slice(1), pile: stock.length > 0 ? pile : [top] };
  };

  const play = (card: Card) => {
    if (!yours || !canPlay(card, top, suit)) return;
    if (isEight(card) && hands.you.length > 1) setAsking(card);
    else put("you", card, suitOf(card));
  };
  const draw = () => {
    if (!yours || round.drew || canPlayAny) return;
    const next = take("you");
    if (!next) return update({ ...round, turn: "computer", stuck: round.stuck + 1, news: "No cards to draw. " });
    const playable = canPlay(next.hands.you[next.hands.you.length - 1], top, suit);
    // With nothing to play after drawing, the turn passes by itself.
    update(playable ? { ...next, drew: true } : { ...next, turn: "computer", stuck: 0, news: "You drew and passed. " });
  };

  useDelayed(turn === "computer" && !winner ? steps : null, 900, () => {
    const card = chooseEightsCard(hands.computer, top, suit);
    if (card !== null) return put("computer", card, isEight(card) ? favouriteSuit(hands.computer.filter((held) => held !== card)) : suitOf(card));
    const next = take("computer");
    if (!next) return update({ ...round, turn: "you", stuck: round.stuck + 1, news: "The computer could not draw. " });
    const drawn = next.hands.computer[next.hands.computer.length - 1];
    if (!canPlay(drawn, top, suit)) return update({ ...next, turn: "you", stuck: 0, news: "The computer drew and passed. " });
    const hand = next.hands.computer.slice(0, -1);
    const nextSuit = isEight(drawn) ? favouriteSuit(hand) : suitOf(drawn);
    update({ ...next, hands: { ...next.hands, computer: hand }, pile: [...next.pile, drawn], suit: nextSuit, turn: "you", stuck: 0, news: `The computer drew and played${isEight(drawn) ? `, and chose ${SUIT_NAMES[nextSuit]}` : ""}. ` });
  });

  useGameKeys((event) => {
    if (event.key.toLowerCase() !== "d") return false;
    draw();
    return true;
  });

  const status = () => {
    if (winner === "draw") return "Nobody can play. It's a draw";
    if (winner) return `${blocked ? "Nobody can play. " : ""}${winner === "you" ? "You win!" : "The computer wins"}`;
    if (asking !== null) return "Choose the suit that follows";
    if (!yours) return `${round.news}The computer is playing…`;
    return `${round.news}${canPlayAny ? "Your turn" : "Nothing fits, so draw a card"}`;
  };

  return (
    <GameLayout
      status={status()}
      stats={[["Your cards", hands.you.length], ["Computer", hands.computer.length], ["Rounds won", `${wins.you}–${wins.computer}`]]}
      over={winner !== null}
      onRestart={() => update(deal())}
    >
      <div className="mx-auto max-w-(--wide) space-y-6 rounded-[var(--radius)] border border-border bg-card p-3 sm:p-6">
        <div aria-label={`The computer holds ${hands.computer.length} cards`} role="img" className="flex justify-center">
          {hands.computer.map((card, index) => (
            <div key={card} className={cn("w-11 shrink-0 sm:w-14", index > 0 && "-ml-6")}>
              <PlayingCard card={winner ? card : null} />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-4">
          <div className="w-20 sm:w-24">
            <PlayingCard card={null} disabled={!yours || canPlayAny} onPress={draw} />
            <p className="meta mt-2 text-center">Draw ({stock.length})</p>
          </div>
          <div className="w-20 sm:w-24">
            <PlayingCard card={top} />
            <p className="meta mt-2 text-center">
              Follow <span className={suit === 1 || suit === 2 ? "text-destructive" : "text-foreground"}>{SUITS[suit]}&#xFE0E;</span> {SUIT_NAMES[suit]}
            </p>
          </div>
        </div>

        {asking !== null && (
          <div role="group" aria-label="Suit" className="flex flex-wrap justify-center gap-2">
            {SUITS.map((sign, index) => (
              <button key={sign} type="button" className="chip" onClick={() => put("you", asking, index)}>
                {sign}&#xFE0E; {SUIT_NAMES[index]}
              </button>
            ))}
          </div>
        )}

        <div data-grid className="flex flex-wrap justify-center gap-1.5 pt-2">
          {hands.you.map((card, index) => {
            const playable = yours && canPlay(card, top, suit);
            return (
              <div key={card} className={cn("w-14 transition-transform sm:w-18", playable && "-translate-y-2")}>
                <PlayingCard card={card} nav={cell(index)} selected={asking === card} disabled={!playable} onPress={() => play(card)} />
              </div>
            );
          })}
        </div>
      </div>
    </GameLayout>
  );
}
