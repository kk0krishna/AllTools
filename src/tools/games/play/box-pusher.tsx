"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { ArrowPad, directionOf, GameLayout, useBest, useGameKeys, useSwipe, type GameProps } from "../kit";
import { isCleared, openLevel, step } from "../logic/boxes";
import { LEVELS } from "../logic/boxes-levels";

export default function BoxPusher({ slug }: GameProps) {
  const [level, setLevel] = useState(0);
  const [history, setHistory] = useState(() => [openLevel(0)]);
  const [best, report] = useBest(`${slug}-${level}`, "lower");
  const room = history[history.length - 1];
  const steps = history.length - 1;
  const won = isCleared(room);

  const open = (next: number) => {
    setLevel(next);
    setHistory([openLevel(next)]);
  };
  const move = (dx: number, dy: number) => {
    if (won) return;
    const next = step(room, dx, dy);
    if (next === room) return;
    setHistory([...history, next]);
    if (isCleared(next)) report(steps + 1);
  };
  const undo = () => setHistory(history.slice(0, Math.max(steps, 1)));

  useGameKeys((event) => {
    if (event.key.toLowerCase() === "u") {
      undo();
      return true;
    }
    const way = directionOf(event);
    if (!way) return false;
    move(way[0], way[1]);
    return true;
  });
  const swipe = useSwipe(move);

  const isLast = level === LEVELS.length - 1;
  return (
    <GameLayout
      status={won ? `Level cleared in ${steps} steps${isLast ? ". That was the last one!" : "!"}` : "Push every crate onto a mark"}
      stats={[["Level", `${level + 1} of ${LEVELS.length}`], ["Steps", steps], ["Best", best ?? "–"]]}
      onRestart={() => open(level)}
      restartLabel="Restart level"
      options={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="chip disabled:opacity-40" disabled={steps === 0} onClick={undo}>
              Undo
            </button>
            {won && !isLast && (
              <button type="button" className="chip" aria-pressed onClick={() => open(level + 1)}>
                Next level
              </button>
            )}
          </div>
          <div>
            <p className="meta mb-2">Level</p>
            <div className="flex flex-wrap gap-1.5">
              {LEVELS.map((_, index) => (
                <button key={index} type="button" className="chip min-w-10 justify-center" aria-pressed={index === level} aria-label={`Level ${index + 1}`} onClick={() => open(index)}>
                  {index + 1}
                </button>
              ))}
            </div>
          </div>
        </>
      }
    >
      <div
        {...swipe}
        role="img"
        aria-label={`Warehouse, ${[...room.crates].filter((crate) => room.goals.has(crate)).length} of ${room.crates.size} crates in place`}
        className="mx-auto grid max-w-(--board) touch-none overflow-hidden rounded-[var(--radius)] border border-border bg-card"
        style={{ gridTemplateColumns: `repeat(${room.width}, 1fr)` }}
      >
        {Array.from({ length: room.width * room.height }, (_, at) => (
          <div key={at} className={cn("relative grid aspect-square place-items-center", room.walls.has(at) && "border border-card bg-muted-foreground")}>
            {room.goals.has(at) && <span className="absolute size-1/4 rotate-45 bg-signal" />}
            {room.crates.has(at) && (
              <span className={cn("relative size-[82%] rounded-md border-2 border-black/40 bg-chart-4 shadow-[inset_0_0_0_4px_rgb(0_0_0/0.12)]", room.goals.has(at) && "bg-chart-3")} />
            )}
            {room.player === at && (
              <span className="relative grid size-[70%] grid-cols-2 place-items-center rounded-full bg-foreground px-[14%]">
                <span className="size-1.5 rounded-full bg-background" />
                <span className="size-1.5 rounded-full bg-background" />
              </span>
            )}
          </div>
        ))}
      </div>
      <ArrowPad onPress={move} />
    </GameLayout>
  );
}
