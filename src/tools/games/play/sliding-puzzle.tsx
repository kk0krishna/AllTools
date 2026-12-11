"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Choice, directionOf, GameLayout, useBest, useGameKeys, type GameProps } from "../kit";
import { isSolved, shuffledTiles, slideTiles } from "../logic/grids";

export default function SlidingPuzzle({ slug }: GameProps) {
  const [size, setSize] = useState(4);
  const [tiles, setTiles] = useState(() => shuffledTiles(4));
  const [moves, setMoves] = useState(0);
  const [best, report] = useBest(`${slug}-${size}`, "lower");
  const won = isSolved(tiles);

  const restart = (next = size) => {
    setSize(next);
    setTiles(shuffledTiles(next));
    setMoves(0);
  };
  const press = (index: number) => {
    if (won) return;
    const next = slideTiles(tiles, size, index);
    if (next === tiles) return;
    setTiles(next);
    setMoves(moves + 1);
    if (isSolved(next)) report(moves + 1);
  };

  useGameKeys((event) => {
    const way = directionOf(event);
    if (!way) return false;
    const gap = tiles.indexOf(0);
    // An arrow pushes a tile that way, so the tile comes from the other side of the gap.
    const x = (gap % size) - way[0];
    const y = Math.floor(gap / size) - way[1];
    if (x >= 0 && x < size && y >= 0 && y < size) press(y * size + x);
    return true;
  });

  return (
    <GameLayout
      status={won ? `Solved in ${moves} moves. You win!` : "Put the tiles in order"}
      stats={[["Moves", moves], ["Best", best ?? "–"]]}
      over={won}
      onRestart={() => restart()}
      restartLabel="Shuffle"
      options={<Choice label="Board" value={size} onChange={restart} options={[[3, "3 × 3"], [4, "4 × 4"], [5, "5 × 5"]]} />}
    >
      <div className="relative mx-auto aspect-square max-w-(--board) rounded-[var(--radius)] border border-border bg-muted">
        {/* Tiles stay in number order in the page and slide by position, so each move is animated. */}
        {Array.from({ length: size * size - 1 }, (_, index) => {
          const tile = index + 1;
          const at = tiles.indexOf(tile);
          const row = Math.floor(at / size);
          const col = at % size;
          return (
            <button
              key={tile}
              type="button"
              onClick={() => press(at)}
              aria-label={`Tile ${tile}, row ${row + 1}, column ${col + 1}`}
              className="absolute top-0 left-0 touch-manipulation p-1 transition-transform duration-150 ease-out focus-visible:z-10"
              style={{ width: `${100 / size}%`, height: `${100 / size}%`, transform: `translate(${col * 100}%, ${row * 100}%)` }}
            >
              <span
                className={cn(
                  "grid size-full place-items-center rounded-md border font-heading text-2xl font-bold tabular-nums sm:text-3xl",
                  at === index ? "border-foreground bg-foreground text-background" : "border-border bg-card",
                )}
              >
                {tile}
              </span>
            </button>
          );
        })}
      </div>
    </GameLayout>
  );
}
