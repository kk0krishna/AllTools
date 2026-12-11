"use client";

import { useState } from "react";
import { formatTime, GameLayout, useBest, useGameKeys, useTicker, type GameProps } from "../kit";
import { newDeck, SUIT_NAMES, SUITS } from "../logic/cards";
import { autoFree, dealFreeCell, freeCards, freeTarget, isFreeWon, moveFree, type FreeSpot, type FreeTarget } from "../logic/patience";
import { EmptySlot, PlayingCard } from "./card";
import { useCardDrag } from "./drag";

/** Keys for dragging: "column-3:5" is a card in a column and "cell-2:0" a free cell. */
const spotOf = (key: string): FreeSpot => {
  const [place, at] = key.split(":");
  const [kind, number] = place.split("-");
  return kind === "cell" ? { kind, cell: Number(number) } : { kind: "column", column: Number(number), at: Number(at) };
};
const targetOf = (key: string): FreeTarget => {
  const [kind, number] = key.split("-");
  return kind === "cell" ? { kind, cell: Number(number) } : kind === "column" ? { kind, column: Number(number) } : { kind: "foundation" };
};

export default function FreeCellGame({ slug }: GameProps) {
  const [history, setHistory] = useState(() => [dealFreeCell(newDeck())]);
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState("");
  const [held, setHeld] = useState(false);
  const [best, report] = useBest(slug, "lower");
  const game = history[history.length - 1];
  const moves = history.length - 1;
  const won = isFreeWon(game);
  useTicker(!won && moves > 0, 1000, () => setSeconds((old) => old + 1));

  const go = (next: typeof game | null, refusal: string) => {
    setNote(next ? "" : refusal);
    if (!next) return;
    setHistory([...history, next]);
    setHeld(false);
    if (isFreeWon(next)) report(seconds);
  };
  // Cards nothing else can need go home by themselves, unless you have just undone that.
  const auto = won || held || moves === 0 ? null : autoFree(game);
  useTicker(auto !== null, 160, () => go(auto, ""));

  const tap = (spot: FreeSpot) => {
    const to = freeTarget(game, spot);
    go(to && moveFree(game, spot, to), freeCards(game, spot) ? "No place for that, or too few free cells" : "Those cards are not in order");
  };
  const undo = () => {
    setHistory(history.slice(0, Math.max(moves, 1)));
    setHeld(true);
    setNote("");
  };
  const { table, dragging, carried } = useCardDrag((from, to) => go(moveFree(game, spotOf(from), targetOf(to)), "It does not fit there"));
  const lifted = dragging ? spotOf(dragging) : null;

  useGameKeys((event) => {
    if (event.key.toLowerCase() !== "u") return false;
    undo();
    return true;
  });

  return (
    <GameLayout
      status={won ? `Solved in ${formatTime(seconds)}. You win!` : note || "Tap or drag a card"}
      stats={[["Home", `${game.foundations.reduce((a, b) => a + b, 0)} of 52`], ["Moves", moves], ["Time", formatTime(seconds)], ["Best", best === null ? "–" : formatTime(best)]]}
      over={won}
      onRestart={() => {
        setHistory([dealFreeCell(newDeck())]);
        setSeconds(0);
        setNote("");
      }}
      restartLabel="New deal"
      options={
        <>
          <button type="button" className="chip disabled:opacity-40" disabled={moves === 0 || won} onClick={undo}>
            Undo
          </button>
          <button type="button" className="chip disabled:opacity-40" disabled={moves === 0} onClick={() => setHistory(history.slice(0, 1))}>
            Start this deal again
          </button>
        </>
      }
    >
      <div {...table} className="mx-auto max-w-(--wide) touch-none">
        <div className="grid grid-cols-8 gap-1 sm:gap-2.5">
          {game.cells.map((card, cell) => (
            <div key={cell} data-drop={`cell-${cell}`} {...(card === null ? {} : { "data-drag": `cell-${cell}:0` })} style={lifted?.kind === "cell" && lifted.cell === cell ? carried : undefined}>
              {card === null ? <EmptySlot label={`Free cell ${cell + 1}`} onPress={() => setNote("A free cell holds one card")} /> : <PlayingCard card={card} onPress={() => tap({ kind: "cell", cell })} />}
            </div>
          ))}
          {game.foundations.map((count, suit) => (
            <div key={suit} data-drop={`home-${suit}`}>
              {count > 0 ? <PlayingCard card={suit * 13 + count - 1} /> : <EmptySlot label={`Foundation of ${SUIT_NAMES[suit]}, empty`} sign={`${SUITS[suit]}︎`} onPress={() => setNote("Build up from the ace")} />}
            </div>
          ))}
        </div>
        <div className="mt-3 grid min-h-80 grid-cols-8 items-start gap-1 sm:mt-5 sm:min-h-96 sm:gap-2.5">
          {game.columns.map((cards, column) => (
            <div key={column} data-drop={`column-${column}`} className="min-h-72 sm:min-h-96">
              {cards.length === 0 && <span className="block aspect-[5/7] rounded-md border-2 border-dashed border-border" />}
              {cards.map((card, at) => (
                <div
                  key={card}
                  data-drag={`column-${column}:${at}`}
                  style={{ marginTop: at === 0 ? 0 : `${-98 - Math.max(cards.length - 8, 0) * 2.5}%`, ...(lifted?.kind === "column" && lifted.column === column && at >= lifted.at && freeCards(game, lifted) ? carried : {}) }}
                >
                  <PlayingCard card={card} className="relative" onPress={() => tap({ kind: "column", column, at })} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </GameLayout>
  );
}
