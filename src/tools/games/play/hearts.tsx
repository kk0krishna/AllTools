"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, useDelayed, useGridNav, type GameProps } from "../kit";
import type { Card } from "../logic/cards";
import { chooseHeartsCard, clearTrick, dealHearts, isOver, legalCards, LIMIT, passTo, playCard, startHand, winnerOfTrick } from "../logic/hearts";
import { PlayingCard } from "./card";

/** Seats go clockwise from you: left, across, right. */
const NAMES = ["You", "Ana", "Ben", "Cleo"];
const PASSING = ["", "to Ana on your left", "to Ben across", "to Cleo on your right"];
const SEATS = ["bottom-0 left-1/2 -translate-x-1/2", "top-1/2 left-0 -translate-y-1/2", "top-0 left-1/2 -translate-x-1/2", "top-1/2 right-0 -translate-y-1/2"];

export default function Hearts({}: GameProps) {
  const [game, setGame] = useState(() => dealHearts());
  const [chosen, setChosen] = useState<Card[]>([]);
  const [steps, setSteps] = useState(0);
  const hand = game.hands[0];
  const { cell } = useGridNav(Math.max(hand.length, 1), Math.max(hand.length, 1));

  const away = passTo(game.round);
  const handOver = game.tricks === 13;
  const passing = game.turn === -1 && !handOver && away > 0;
  const over = isOver(game);
  const full = game.trick.length === 4;
  const yours = game.turn === 0 && !full && !handOver;
  const legal = yours ? legalCards(game) : [];

  const update = (next: typeof game) => {
    setGame(next);
    setSteps(steps + 1);
  };
  // A hand without passing starts by itself.
  useDelayed(game.turn === -1 && !handOver && away === 0 ? `start${steps}` : null, 600, () => update(startHand(game, [])));
  useDelayed(full ? `trick${steps}` : null, 1300, () => update(clearTrick(game)));
  useDelayed(game.turn > 0 && !full ? `play${steps}` : null, 650, () => update(playCard(game, chooseHeartsCard(game))));

  const press = (card: Card) => {
    if (passing) {
      if (chosen.includes(card)) setChosen(chosen.filter((other) => other !== card));
      else if (chosen.length < 3) setChosen([...chosen, card]);
    } else if (legal.includes(card)) update(playCard(game, card));
  };

  const lowest = Math.min(...game.totals);
  const status = () => {
    if (over) return game.totals[0] === lowest ? "Lowest score. You win!" : `${NAMES[game.totals.indexOf(lowest)]} wins with ${lowest}`;
    if (handOver) return `Hand finished. You took ${game.taken[0]}`;
    if (passing) return `Choose three cards to pass ${PASSING[away]}`;
    if (full) return `${NAMES[winnerOfTrick(game.trick)]} ${winnerOfTrick(game.trick) === 0 ? "take" : "takes"} the trick`;
    if (yours) return game.trick.length === 0 ? "Your lead" : "Your turn";
    return game.turn > 0 ? `${NAMES[game.turn]} is playing…` : "Dealing…";
  };

  return (
    <GameLayout
      status={status()}
      stats={NAMES.map((name, seat) => [name, `${game.totals[seat]}${handOver ? "" : ` +${game.taken[seat]}`}`] as const)}
      over={over}
      onRestart={() => {
        update(dealHearts());
        setChosen([]);
      }}
      restartLabel="New game"
      options={<p className="max-w-[34ch] text-sm text-muted-foreground">Low score wins. Hearts are one point each and the queen of spades is thirteen. The game ends when someone reaches {LIMIT}.</p>}
    >
      <div className="mx-auto max-w-(--wide) rounded-[var(--radius)] border border-border bg-card p-2 sm:p-5">
        <div className="relative mx-auto h-64 max-w-sm sm:h-72">
          {NAMES.map((name, seat) => {
            const played = game.trick.find((play) => play.seat === seat);
            const turn = seat === game.turn && !full;
            return (
              <div key={name} className={cn("absolute grid w-16 justify-items-center gap-1", SEATS[seat])}>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", turn ? "bg-foreground text-background" : "text-muted-foreground")}>{name}</span>
                {played ? (
                  <div className={cn("w-13 animate-in duration-200 zoom-in-75 fade-in", full && winnerOfTrick(game.trick) === seat && "rounded-md ring-3 ring-signal")}>
                    <PlayingCard card={played.card} />
                  </div>
                ) : (
                  <span className="block aspect-[5/7] w-13 rounded-md border-2 border-dashed border-border" />
                )}
              </div>
            );
          })}
          {passing && (
            <button type="button" className="btn-flood absolute top-1/2 left-1/2 -translate-1/2 disabled:opacity-40" data-variant="solid" disabled={chosen.length < 3} onClick={() => {
              update(startHand(game, chosen));
              setChosen([]);
            }}>
              Pass {chosen.length} of 3
            </button>
          )}
          {handOver && !over && (
            <button type="button" className="btn-flood absolute top-1/2 left-1/2 -translate-1/2" data-variant="solid" onClick={() => update(dealHearts(game.totals, game.round + 1))}>
              Next hand
            </button>
          )}
        </div>
        <div data-grid className="mt-4 flex flex-wrap justify-center gap-1 pt-2">
          {hand.map((card, index) => {
            const ready = passing || legal.includes(card);
            return (
              <div key={card} className={cn("w-[12.8%] max-w-18 transition-transform", yours && ready && "-translate-y-1.5")}>
                <PlayingCard card={card} nav={cell(index)} selected={chosen.includes(card)} disabled={!ready} onPress={() => press(card)} />
              </div>
            );
          })}
        </div>
      </div>
    </GameLayout>
  );
}
