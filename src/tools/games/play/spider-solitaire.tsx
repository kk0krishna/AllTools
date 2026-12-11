"use client";

import { useState } from "react";
import { Choice, formatTime, GameLayout, useBest, useGameKeys, useTicker, type GameProps } from "../kit";
import { SUIT_NAMES, SUITS } from "../logic/cards";
import { dealRow, dealSpider, isSpiderWon, moveSpider, spiderRun, spiderTarget } from "../logic/patience";
import { PlayingCard } from "./card";
import { useCardDrag } from "./drag";

/** How far each card hides the one before, tighter in a long column. */
const overlap = (count: number, up: boolean) => `${up ? Math.min(-100 - Math.max(count - 9, 0) * 3, -100) : -126}%`;

export default function SpiderSolitaire({ slug }: GameProps) {
  const [suits, setSuits] = useState<1 | 2 | 4>(1);
  const [history, setHistory] = useState(() => [dealSpider(1)]);
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState("");
  const [best, report] = useBest(`${slug}-${suits}`, "lower");
  const game = history[history.length - 1];
  const moves = history.length - 1;
  const won = isSpiderWon(game);
  useTicker(!won && moves > 0, 1000, () => setSeconds((old) => old + 1));

  const restart = (next = suits) => {
    setSuits(next);
    setHistory([dealSpider(next)]);
    setSeconds(0);
    setNote("");
  };
  const go = (next: typeof game | null, refusal: string) => {
    setNote(next ? "" : refusal);
    if (!next) return;
    setHistory([...history, next]);
    if (isSpiderWon(next)) report(moves + 1);
  };
  const tap = (column: number, at: number) => {
    const to = spiderTarget(game, column, at);
    go(to === null ? null : moveSpider(game, column, at, to), spiderRun(game, column, at) ? "No place for that yet" : "Only a run of one suit can move together");
  };
  const deal = () => go(dealRow(game), game.stock.length === 0 ? "No cards left to deal" : "Fill every empty column before dealing");
  const undo = () => {
    setHistory(history.slice(0, Math.max(moves, 1)));
    setNote("");
  };

  const { table, dragging, carried } = useCardDrag((from, to) => {
    const [column, at] = from.split(":").map(Number);
    go(moveSpider(game, column, at, Number(to)), "It does not fit there");
  });
  const [dragColumn, dragAt] = (dragging ?? "-1:0").split(":").map(Number);

  useGameKeys((event) => {
    const key = event.key.toLowerCase();
    if (key === "d") deal();
    else if (key === "u") undo();
    else return false;
    return true;
  });

  return (
    <GameLayout
      status={won ? `All eight runs in ${moves} moves. You win!` : note || "Build runs from king to ace"}
      stats={[["Runs", `${game.done.length} of 8`], ["Moves", moves], ["Time", formatTime(seconds)], ["Fewest", best ?? "–"]]}
      over={won}
      onRestart={() => restart()}
      restartLabel="New deal"
      options={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="chip disabled:opacity-40" disabled={moves === 0 || won} onClick={undo}>
              Undo
            </button>
            <button type="button" className="chip disabled:opacity-40" disabled={game.stock.length === 0} onClick={deal}>
              Deal a row
              <span className="chip__count">{game.stock.length / 10}</span>
            </button>
          </div>
          <Choice label="Suits" value={suits} onChange={restart} options={[[1, "One, easy"], [2, "Two"], [4, "Four, hard"]]} />
        </>
      }
    >
      <div {...table} className="mx-auto max-w-(--wide) touch-none">
        <div className="grid min-h-80 grid-cols-10 items-start gap-[3px] sm:min-h-96 sm:gap-2">
          {game.columns.map((cards, column) => (
            <div key={column} data-drop={column} className="min-h-72 sm:min-h-96">
              {cards.length === 0 && <span className="block aspect-[5/7] rounded-md border-2 border-dashed border-border" />}
              {cards.map(({ id, card, up }, at) => {
                const lifted = dragging !== null && dragColumn === column && at >= dragAt && spiderRun(game, column, dragAt) !== null;
                return (
                  <div key={id} style={{ marginTop: at === 0 ? 0 : overlap(cards.length, cards[at - 1].up), ...(lifted ? carried : {}) }} {...(up ? { "data-drag": `${column}:${at}` } : {})}>
                    {up ? <PlayingCard card={card} className="relative" onPress={() => tap(column, at)} /> : <PlayingCard card={null} />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-3 flex min-h-8 items-center gap-2">
          {game.done.map((suit, index) => (
            <span key={index} role="img" aria-label={`Finished run of ${SUIT_NAMES[suit]}`} className={`grid h-9 w-7 place-items-center rounded border border-[#b9bdb5] bg-[#fffefb] text-lg ${suit === 1 || suit === 2 ? "text-[#c4161c]" : "text-[#111614]"}`}>
              {SUITS[suit]}&#xFE0E;
            </span>
          ))}
        </div>
      </div>
    </GameLayout>
  );
}
