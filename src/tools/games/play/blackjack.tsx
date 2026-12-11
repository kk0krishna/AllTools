"use client";

import { useState } from "react";
import { Choice, GameLayout, useBest, useGameKeys, type GameProps } from "../kit";
import { handValue, isBlackjack, newDeck, payout, settleBlackjack, type BlackjackResult, type Card } from "../logic/cards";
import { PlayingCard } from "./card";

const START_CHIPS = 100;
const DEALER_STANDS = 17;
const WORDS: Record<BlackjackResult, string> = { blackjack: "Blackjack! You win", win: "You win!", push: "A tie. Your bet comes back", lose: "The dealer wins" };

interface Table {
  deck: readonly Card[];
  player: readonly Card[];
  dealer: readonly Card[];
  bet: number;
  result: BlackjackResult | null;
}

export default function Blackjack({ slug }: GameProps) {
  const [chips, setChips] = useState(START_CHIPS);
  const [bet, setBet] = useState(10);
  const [table, setTable] = useState<Table | null>(null);
  const [best, report] = useBest(slug);

  const playing = table !== null && table.result === null;
  const broke = !playing && chips === 0;
  const stake = Math.min(bet, chips);

  /** Pays out and shows the dealer's cards. `paid` is what is left after the bet was put down. */
  const finish = (next: Table, paid: number) => {
    const result = settleBlackjack(next.player, next.dealer);
    const total = paid + payout(result, next.bet);
    setTable({ ...next, result });
    setChips(total);
    report(total);
  };

  const deal = () => {
    if (playing || chips === 0) return;
    const deck = newDeck();
    const next: Table = { player: [deck[0], deck[2]], dealer: [deck[1], deck[3]], deck: deck.slice(4), bet: stake, result: null };
    setChips(chips - stake);
    if (isBlackjack(next.player) || isBlackjack(next.dealer)) finish(next, chips - stake);
    else setTable(next);
  };

  const dealerPlays = (from: Table, paid: number) => {
    let { dealer, deck } = from;
    while (handValue(dealer).total < DEALER_STANDS) {
      dealer = [...dealer, deck[0]];
      deck = deck.slice(1);
    }
    finish({ ...from, dealer, deck }, paid);
  };

  const hit = () => {
    if (!playing) return;
    const next = { ...table, player: [...table.player, table.deck[0]], deck: table.deck.slice(1) };
    const { total } = handValue(next.player);
    if (total > 21) finish(next, chips);
    else if (total === 21) dealerPlays(next, chips);
    else setTable(next);
  };
  const stand = () => {
    if (playing) dealerPlays(table, chips);
  };
  const canDouble = playing && table.player.length === 2 && chips >= table.bet;
  const double = () => {
    if (!canDouble) return;
    const next = { ...table, bet: table.bet * 2, player: [...table.player, table.deck[0]], deck: table.deck.slice(1) };
    const left = chips - table.bet;
    setChips(left);
    if (handValue(next.player).total > 21) finish(next, left);
    else dealerPlays(next, left);
  };

  useGameKeys((event) => {
    const action = { h: hit, s: stand, d: double, n: deal }[event.key.toLowerCase()];
    action?.();
    return action !== undefined;
  });

  const status = broke ? "You are out of chips" : !table ? "Place your bet and deal" : table.result ? WORDS[table.result] : "Hit or stand?";
  const hidden = playing ? 1 : 0;
  const hand = (title: string, cards: readonly Card[], total: string) => (
    <div>
      <p className="meta mb-2">
        {title} · {total}
      </p>
      <div className="flex min-h-32 flex-wrap gap-2">
        {cards.map((card, index) => (
          <div key={card} className="w-20 animate-in duration-300 fade-in slide-in-from-top-4 sm:w-24">
            <PlayingCard card={title === "Dealer" && index === 1 && hidden ? null : card} />
          </div>
        ))}
      </div>
    </div>
  );
  const totalText = (cards: readonly Card[]) => {
    const { total, soft } = handValue(cards);
    return `${soft ? "soft " : ""}${total}${total > 21 ? ", over" : ""}`;
  };

  return (
    <GameLayout
      status={status}
      stats={[["Chips", chips], ["Bet", playing ? table.bet : stake], ["Best", Math.max(best ?? 0, START_CHIPS)]]}
      over={broke}
      onRestart={() => {
        setChips(START_CHIPS);
        setTable(null);
      }}
      restartLabel="Start over"
      options={!playing && <Choice label="Bet" value={bet} onChange={setBet} options={[[5, "5"], [10, "10"], [25, "25"], [50, "50"]]} />}
    >
      <div className="mx-auto max-w-xl space-y-6 rounded-[var(--radius)] border border-border bg-card p-4 sm:p-6">
        {table ? (
          <>
            {hand("Dealer", table.dealer, playing ? "one card hidden" : totalText(table.dealer))}
            {hand("You", table.player, totalText(table.player))}
          </>
        ) : (
          <p className="grid min-h-72 place-items-center text-center text-muted-foreground">You have {chips} pretend chips. They have no value.</p>
        )}
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          {playing ? (
            <>
              <button type="button" className="btn-flood" data-variant="solid" onClick={hit}>
                Hit
              </button>
              <button type="button" className="btn-flood" onClick={stand}>
                Stand
              </button>
              <button type="button" className="btn-flood disabled:opacity-40" disabled={!canDouble} onClick={double}>
                Double
              </button>
            </>
          ) : (
            <button type="button" className="btn-flood disabled:opacity-40" data-variant="solid" disabled={broke} onClick={deal}>
              Deal
            </button>
          )}
        </div>
      </div>
    </GameLayout>
  );
}
