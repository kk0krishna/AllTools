"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, useBest, useGridNav, type GameProps } from "../kit";
import { newLights, pressLight } from "../logic/grids";

export default function LightsOff({ slug }: GameProps) {
  const [size, setSize] = useState(5);
  const [lights, setLights] = useState(() => newLights(5));
  const [moves, setMoves] = useState(0);
  const [best, report] = useBest(`${slug}-${size}`, "lower");
  const { cell } = useGridNav(size, size * size);
  const won = !lights.some(Boolean);

  const restart = (nextSize = size) => {
    setSize(nextSize);
    setLights(newLights(nextSize));
    setMoves(0);
  };

  const press = (index: number) => {
    if (won) return;
    const next = pressLight(lights, size, index);
    setLights(next);
    setMoves(moves + 1);
    if (!next.some(Boolean)) report(moves + 1);
  };

  return (
    <GameLayout
      status={won ? `All dark in ${moves} moves. You win!` : "Turn every light off"}
      stats={[["Lights on", lights.filter(Boolean).length], ["Moves", moves], ["Best", best ?? "–"]]}
      over={won}
      onRestart={() => restart()}
      restartLabel="New board"
      options={<Choice label="Board" value={size} onChange={restart} options={[[3, "3 × 3"], [5, "5 × 5"], [7, "7 × 7"]]} />}
    >
      <div data-grid className="mx-auto grid max-w-(--board) gap-1.5" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
        {lights.map((on, index) => (
          <button
            key={index}
            type="button"
            {...cell(index)}
            aria-label={`Row ${Math.floor(index / size) + 1}, column ${(index % size) + 1}`}
            aria-pressed={on}
            onClick={() => press(index)}
            className={cn(
              "aspect-square touch-manipulation rounded-md border transition-colors duration-200",
              on ? "border-chart-4 bg-chart-4 shadow-[0_0_18px_-4px_var(--chart-4)]" : "border-border bg-card hover:border-foreground",
            )}
          />
        ))}
      </div>
    </GameLayout>
  );
}
