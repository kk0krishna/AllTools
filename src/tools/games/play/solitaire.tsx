"use client";

import { useState } from "react";
import { Choice, formatTime, GameLayout, useBest, useGameKeys, useTicker, type GameProps } from "../kit";
import { canFinish, dealKlondike, drawStock, finishStep, isKlondikeWon, klondikeTarget, moveCards, SUIT_NAMES, SUITS, type Pile, type Target } from "../logic/cards";
import { EmptySlot, PlayingCard } from "./card";
import { useCardDrag } from "./drag";

/** Keys for dragging: "waste:0", "home-2:0" and "column-3:1" are cards; the part before the colon is a place to drop. */
const pileOf = (key: string): Pile => {
  const [place, at] = key.split(":");
  const [kind, number] = place.split("-");
  if (kind === "waste") return { kind };
  return kind === "home" ? { kind: "foundation", suit: Number(number) } : { kind: "column", column: Number(number), at: Number(at) };
};
const targetOf = (key: string): Target => (key.startsWith("column") ? { kind: "column", column: Number(key.split("-")[1]) } : { kind: "foundation" });

export default function Solitaire({ slug }: GameProps) {
  const [drawCount, setDrawCount] = useState(1);
  const [history, setHistory] = useState(() => [dealKlondike()]);
  const [note, setNote] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [best, report] = useBest(`${slug}-${drawCount}`, "lower");
  const game = history[history.length - 1];
  const won = isKlondikeWon(game);
  const finishing = canFinish(game);
  const moves = history.length - 1;
  useTicker(!won && moves > 0, 1000, () => setSeconds((old) => old + 1));

  const restart = (count = drawCount) => {
    setDrawCount(count);
    setHistory([dealKlondike()]);
    setNote("");
    setSeconds(0);
  };
  const go = (next: typeof game | null) => {
    if (!next || next === game) return false;
    setHistory([...history, next]);
    setNote("");
    if (isKlondikeWon(next)) report(seconds);
    return true;
  };
  // Every card is face up: the rest plays itself.
  useTicker(finishing, 120, () => go(finishStep(game)));

  const draw = () => go(drawStock(game, drawCount));
  const undo = () => {
    setHistory(history.slice(0, Math.max(moves, 1)));
    setNote("");
  };

  const tap = (pile: Pile) => {
    if (finishing || won) return;
    const to = klondikeTarget(game, pile);
    if (!to || !go(moveCards(game, pile, to))) setNote("No place for that card yet");
  };
  const { table, dragging, carried } = useCardDrag((from, to) => {
    if (!go(moveCards(game, pileOf(from), targetOf(to)))) setNote("It does not fit there");
  });
  const lifted = dragging ? pileOf(dragging) : null;

  useGameKeys((event) => {
    const key = event.key.toLowerCase();
    if (key === "d") draw();
    else if (key === "u") undo();
    else return false;
    return true;
  });

  const waste = game.waste.slice(-Math.min(drawCount, 3));
  return (
    <GameLayout
      status={won ? `Solved in ${formatTime(seconds)}. You win!` : finishing ? "Finishing for you…" : note || "Tap or drag a card"}
      stats={[["Time", formatTime(seconds)], ["Moves", moves], ["Best", best === null ? "–" : formatTime(best)]]}
      over={won}
      onRestart={() => restart()}
      restartLabel="New deal"
      options={
        <>
          <button type="button" className="chip disabled:opacity-40" disabled={moves === 0 || finishing || won} onClick={undo}>
            Undo
          </button>
          <Choice label="Draw" value={drawCount} onChange={restart} options={[[1, "One card"], [3, "Three cards"]]} />
        </>
      }
    >
      <div {...table} className="mx-auto max-w-(--wide) touch-none">
        <div className="grid grid-cols-7 gap-1 sm:gap-3">
          {game.stock.length > 0 ? <PlayingCard card={null} onPress={draw} /> : <EmptySlot label="Turn the pile over" sign="↻" onPress={draw} />}
          <div className="relative col-span-2">
            {waste.map((card, index) => (
              <div key={card} className="absolute top-0 w-[calc(50%-0.125rem)] sm:w-[calc(50%-0.375rem)]" style={{ left: `${index * 22}%` }}>
                {index === waste.length - 1 ? (
                  <div data-drag="waste:0" style={lifted?.kind === "waste" ? carried : undefined}>
                    <PlayingCard card={card} onPress={() => tap({ kind: "waste" })} />
                  </div>
                ) : (
                  <PlayingCard card={card} />
                )}
              </div>
            ))}
          </div>
          {game.foundations.map((count, suit) => {
            const pile: Pile = { kind: "foundation", suit };
            return (
              <div key={suit} data-drop={`home-${suit}`} {...(count > 0 ? { "data-drag": `home-${suit}:0` } : {})} style={lifted?.kind === "foundation" && lifted.suit === suit ? carried : undefined}>
                {count > 0 ? (
                  <PlayingCard card={suit * 13 + count - 1} onPress={() => tap(pile)} />
                ) : (
                  <EmptySlot label={`Foundation of ${SUIT_NAMES[suit]}, empty`} sign={`${SUITS[suit]}\uFE0E`} onPress={() => setNote("Build up from the ace")} />
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 grid min-h-72 grid-cols-7 items-start gap-1 sm:mt-6 sm:min-h-96 sm:gap-3">
          {game.columns.map((column, index) => {
            return (
              <div key={index} data-drop={`column-${index}`} className="min-h-72 sm:min-h-96">
                {column.up.length === 0 && <EmptySlot label={`Column ${index + 1}, empty`} onPress={() => setNote("Only a king can go here")} />}
                {column.down.map((card, at) => (
                  <div key={card} className={at > 0 ? "-mt-[125%]" : ""}>
                    <PlayingCard card={null} />
                  </div>
                ))}
                {column.up.map((card, at) => {
                  const pile: Pile = { kind: "column", column: index, at };
                  return (
                    <div
                      key={card}
                      data-drag={`column-${index}:${at}`}
                      className={at > 0 ? "-mt-[98%]" : column.down.length > 0 ? "-mt-[125%]" : ""}
                      style={lifted?.kind === "column" && lifted.column === index && at >= lifted.at ? carried : undefined}
                    >
                      <PlayingCard card={card} className="relative" onPress={() => tap(pile)} />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </GameLayout>
  );
}
