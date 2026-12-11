"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { ArrowPad, directionOf, GameLayout, useBest, useGameKeys, useSwipe, type GameProps } from "../kit";
import { addRandomTile, canMove, hasWon, newBoard, slide } from "../logic/tiles2048";

const PAINT: Record<number, string> = {
  2: "bg-muted text-foreground",
  4: "bg-chart-4/25 text-foreground",
  8: "bg-chart-4/60 text-foreground",
  16: "bg-chart-4 text-[#111614]",
  32: "bg-chart-3/70 text-[#ffffff] dark:text-[#0b0e0d]",
  64: "bg-chart-3 text-[#ffffff] dark:text-[#0b0e0d]",
  128: "bg-chart-5/75 text-[#ffffff] dark:text-[#0b0e0d]",
  256: "bg-chart-5 text-[#ffffff] dark:text-[#0b0e0d]",
  512: "bg-chart-1/80 text-signal-foreground",
  1024: "bg-chart-1 text-signal-foreground",
};

const fresh = () => ({ cells: newBoard(), score: 0, added: -1, merged: [] as number[], moves: 0 });

export default function Tiles2048({ slug }: GameProps) {
  const [game, setGame] = useState(fresh);
  const [carryOn, setCarryOn] = useState(false);
  const [best, report] = useBest(slug);
  const won = hasWon(game.cells) && !carryOn;
  const stuck = !canMove(game.cells);

  const move = (dx: number, dy: number) => {
    if (won || stuck) return;
    const { cells, gained, moved, merged } = slide(game.cells, dx, dy);
    if (!moved) return;
    const next = addRandomTile(cells);
    setGame({ cells: next.cells, score: game.score + gained, added: next.added, merged, moves: game.moves + 1 });
    if (gained > 0) report(game.score + gained);
  };

  useGameKeys((event) => {
    const way = directionOf(event);
    if (!way) return false;
    move(way[0], way[1]);
    return true;
  });
  const swipe = useSwipe(move);

  return (
    <GameLayout
      status={won ? "You made 2048. You win!" : stuck ? `No moves left. You scored ${game.score}` : "Join equal tiles"}
      stats={[["Score", game.score], ["Best", Math.max(best ?? 0, game.score)]]}
      over={won || stuck}
      onRestart={() => {
        setGame(fresh());
        setCarryOn(false);
      }}
      options={
        won && (
          <button type="button" className="chip" onClick={() => setCarryOn(true)}>
            Keep going
          </button>
        )
      }
    >
      <div {...swipe} role="group" aria-label="Board" className="mx-auto grid max-w-(--board) touch-none grid-cols-4 gap-2 rounded-[var(--radius)] border border-border bg-card p-2 sm:gap-3 sm:p-3">
        {game.cells.map((value, index) => (
          <div
            // A new key replays the pop when a tile appears or merges.
            key={index === game.added || game.merged.includes(index) ? `${index}-${game.moves}` : index}
            aria-label={`Row ${Math.floor(index / 4) + 1}, column ${(index % 4) + 1}: ${value || "empty"}`}
            role="img"
            className={cn(
              "grid aspect-square place-items-center rounded-md font-heading font-bold tabular-nums",
              value < 100 ? "text-4xl" : value < 1000 ? "text-3xl" : "text-2xl",
              value ? (PAINT[value] ?? "bg-foreground text-background") : "bg-background",
              (index === game.added || game.merged.includes(index)) && "animate-in zoom-in-75 duration-150",
            )}
          >
            {value || ""}
          </div>
        ))}
      </div>
      <ArrowPad onPress={move} />
    </GameLayout>
  );
}
