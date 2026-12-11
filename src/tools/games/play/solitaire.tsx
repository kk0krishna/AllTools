"use client";

import { useState } from "react";
import { Choice, formatTime, GameLayout, useBest, useGameKeys, useTicker, type GameProps } from "../kit";
import { canFinish, cardsAt, dealKlondike, drawStock, finishStep, isKlondikeWon, moveCards, SUIT_NAMES, SUITS, type Pile, type Target } from "../logic/cards";
import { EmptySlot, PlayingCard } from "./card";

const samePile = (a: Pile | null, b: Pile) => a !== null && JSON.stringify(a) === JSON.stringify(b);

export default function Solitaire({ slug }: GameProps) {
  const [drawCount, setDrawCount] = useState(1);
  const [history, setHistory] = useState(() => [dealKlondike()]);
  const [chosen, setChosen] = useState<Pile | null>(null);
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
    setChosen(null);
    setSeconds(0);
  };
  const go = (next: typeof game | null) => {
    if (!next || next === game) return false;
    setHistory([...history, next]);
    setChosen(null);
    if (isKlondikeWon(next)) report(seconds);
    return true;
  };
  // Every card is face up: the rest plays itself.
  useTicker(finishing, 120, () => go(finishStep(game)));

  const draw = () => go(drawStock(game, drawCount));
  const undo = () => {
    setHistory(history.slice(0, Math.max(moves, 1)));
    setChosen(null);
  };

  /** Moves the chosen card here; otherwise chooses what was pressed. Pressing a chosen card again sends it home. */
  const press = (pile: Pile | null, target: Target | null) => {
    if (finishing || won) return;
    if (chosen && pile && samePile(chosen, pile)) {
      if (!go(moveCards(game, chosen, { kind: "foundation" }))) setChosen(null);
    } else if (!(chosen && target && go(moveCards(game, chosen, target)))) {
      setChosen(pile && cardsAt(game, pile).length > 0 ? pile : null);
    }
  };

  useGameKeys((event) => {
    const key = event.key.toLowerCase();
    if (key === "d") draw();
    else if (key === "u") undo();
    else if (key === "escape") setChosen(null);
    else return false;
    return true;
  });

  const waste = game.waste.slice(-Math.min(drawCount, 3));
  return (
    <GameLayout
      status={won ? `Solved in ${formatTime(seconds)}. You win!` : finishing ? "Finishing for you…" : chosen ? "Now choose where it goes" : "Choose a card"}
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
      <div className="mx-auto max-w-2xl">
        <div className="grid grid-cols-7 gap-1 sm:gap-3">
          {game.stock.length > 0 ? <PlayingCard card={null} onPress={draw} /> : <EmptySlot label="Turn the pile over" sign="↻" onPress={draw} />}
          <div className="relative col-span-2">
            {waste.map((card, index) => (
              <div key={card} className="absolute top-0 w-[calc(50%-0.125rem)] sm:w-[calc(50%-0.375rem)]" style={{ left: `${index * 22}%` }}>
                {index === waste.length - 1 ? (
                  <PlayingCard card={card} selected={chosen?.kind === "waste"} onPress={() => press({ kind: "waste" }, null)} />
                ) : (
                  <PlayingCard card={card} />
                )}
              </div>
            ))}
          </div>
          {game.foundations.map((count, suit) => {
            const pile: Pile = { kind: "foundation", suit };
            const onPress = () => press(pile, { kind: "foundation" });
            return count > 0 ? (
              <PlayingCard key={suit} card={suit * 13 + count - 1} selected={samePile(chosen, pile)} onPress={onPress} />
            ) : (
              <EmptySlot key={suit} label={`Foundation of ${SUIT_NAMES[suit]}, empty`} sign={`${SUITS[suit]}︎`} onPress={onPress} />
            );
          })}
        </div>

        <div className="mt-4 grid min-h-72 grid-cols-7 items-start gap-1 sm:mt-6 sm:min-h-96 sm:gap-3">
          {game.columns.map((column, index) => {
            const target: Target = { kind: "column", column: index };
            if (column.up.length === 0) return <EmptySlot key={index} label={`Column ${index + 1}, empty`} onPress={() => press(null, target)} />;
            return (
              <div key={index}>
                {column.down.map((card, at) => (
                  <div key={card} className={at > 0 ? "-mt-[125%]" : ""}>
                    <PlayingCard card={null} />
                  </div>
                ))}
                {column.up.map((card, at) => {
                  const pile: Pile = { kind: "column", column: index, at };
                  return (
                    <div key={card} className={at > 0 ? "-mt-[98%]" : column.down.length > 0 ? "-mt-[125%]" : ""}>
                      <PlayingCard
                        card={card}
                        className="relative"
                        selected={chosen?.kind === "column" && chosen.column === index && at >= chosen.at}
                        onPress={() => press(pile, target)}
                      />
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
