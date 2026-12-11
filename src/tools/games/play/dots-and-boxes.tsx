"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, ModeChoice, useDelayed, useGridNav, type GameProps, type Mode } from "../kit";
import { chooseLine, countBoxes, drawLine, isOver, newDots, sidesOf } from "../logic/dots";

const PAINT = ["bg-chart-1", "bg-chart-5"] as const;
const TINT = ["bg-chart-1/25 text-chart-1", "bg-chart-5/25 text-chart-5"] as const;

export default function DotsAndBoxes({}: GameProps) {
  const [game, setGame] = useState(() => newDots(4));
  const [turns, setTurns] = useState(0);
  const [mode, setMode] = useState<Mode>("computer");
  const [careless, setCareless] = useState(0);
  const { size } = game;
  const side = size * 2 + 1;
  const { cell } = useGridNav(side, side * side, 1);

  const over = isOver(game);
  const thinking = !over && mode === "computer" && game.turn === 1;
  const names = mode === "computer" ? ["You", "Computer"] : ["Red", "Blue"];
  const counts = [countBoxes(game, 0), countBoxes(game, 1)];

  const restart = (nextSize = size) => {
    setGame(newDots(nextSize));
    setTurns(turns + 1);
  };
  const draw = (line: number) => {
    setGame(drawLine(game, line));
    setTurns(turns + 1);
  };
  useDelayed(thinking ? turns : null, 450, () => draw(chooseLine(game, careless === 1)));

  const status = () => {
    if (over && counts[0] === counts[1]) return "It's a draw";
    if (over) return mode === "computer" ? (counts[0] > counts[1] ? "You win!" : "The computer wins") : `${names[counts[0] > counts[1] ? 0 : 1]} wins!`;
    return mode === "computer" ? (thinking ? "The computer is thinking…" : "Your turn") : `${names[game.turn]} to play`;
  };

  /** The line at a place in the drawing grid, where even rows and columns hold dots. */
  const lineAt = (row: number, col: number) => {
    if (row % 2 === 0 && col % 2 === 1) return (row / 2) * size + (col - 1) / 2;
    if (row % 2 === 1 && col % 2 === 0) return size * (size + 1) + ((row - 1) / 2) * (size + 1) + col / 2;
    return null;
  };

  return (
    <GameLayout
      status={status()}
      stats={[[names[0], counts[0]], [names[1], counts[1]]]}
      over={over}
      onRestart={() => restart()}
      options={
        <>
          <ModeChoice
            value={mode}
            onChange={(next) => {
              setMode(next);
              restart();
            }}
          />
          {mode === "computer" && <Choice label="Computer" value={careless} onChange={setCareless} options={[[1, "Easy"], [0, "Hard"]]} />}
          <Choice label="Board" value={size} onChange={restart} options={[[3, "3 × 3"], [4, "4 × 4"], [6, "6 × 6"]]} />
        </>
      }
    >
      <div data-grid className="mx-auto grid max-w-(--board)" style={{ gridTemplateColumns: `repeat(${size}, 1.4rem 1fr) 1.4rem`, gridTemplateRows: `repeat(${size}, 1.4rem 1fr) 1.4rem`, aspectRatio: "1" }}>
        {Array.from({ length: side * side }, (_, index) => {
          const row = Math.floor(index / side);
          const col = index % side;
          const line = lineAt(row, col);
          if (line !== null) {
            const owner = game.lines[line];
            return (
              <button
                key={index}
                type="button"
                {...cell(index)}
                aria-label={`${row % 2 === 0 ? "Across" : "Down"}, row ${Math.floor(row / 2) + 1}, column ${Math.floor(col / 2) + 1}${owner === null ? "" : `, drawn by ${names[owner]}`}`}
                aria-disabled={owner !== null}
                onClick={() => !over && !thinking && owner === null && draw(line)}
                className="group grid touch-manipulation place-items-center focus-visible:z-10 focus-visible:-outline-offset-2"
              >
                <span
                  className={cn(
                    "rounded-full transition-colors",
                    row % 2 === 0 ? "h-1.5 w-full" : "h-full w-1.5",
                    owner === null ? "bg-border group-hover:bg-foreground/50" : PAINT[owner],
                  )}
                />
              </button>
            );
          }
          if (row % 2 === 0) return <span key={index} aria-hidden className="place-self-center size-3 rounded-full bg-foreground" />;
          const box = ((row - 1) / 2) * size + (col - 1) / 2;
          const owner = game.boxes[box];
          return (
            <span key={index} aria-hidden className={cn("grid place-items-center rounded-md font-heading text-lg font-semibold transition-colors", owner !== null && TINT[owner])}>
              {owner === null ? "" : names[owner][0]}
              <span className="sr-only">{sidesOf(box, size).filter((edge) => game.lines[edge] !== null).length}</span>
            </span>
          );
        })}
      </div>
    </GameLayout>
  );
}
