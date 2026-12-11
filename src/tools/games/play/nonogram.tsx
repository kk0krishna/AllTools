"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, useGridNav, type GameProps } from "../kit";
import { cluesOf, colOf, rowOf, runsOf, sameRuns } from "../logic/grids";
import { PICTURES } from "../logic/pictures";

type Mark = "" | "fill" | "cross";
const blank = (index: number): Mark[] => Array<Mark>(PICTURES[index].cells.length).fill("");

export default function Nonogram({}: GameProps) {
  const [index, setIndex] = useState(0);
  const [marks, setMarks] = useState<Mark[]>(() => blank(0));
  const [tool, setTool] = useState<Mark>("fill");
  const [solved, setSolved] = useState<ReadonlySet<number>>(new Set());
  const { name, size, cells } = PICTURES[index];
  const { cell } = useGridNav(size, size * size);

  const clues = cluesOf([...cells].map((sign) => sign === "#"), size);
  const linesDone = (grid: readonly Mark[]) => {
    const filled = grid.map((mark) => mark === "fill");
    return {
      rows: clues.rows.map((runs, row) => sameRuns(runs, runsOf(rowOf(filled, size, row)))),
      cols: clues.cols.map((runs, col) => sameRuns(runs, runsOf(colOf(filled, size, col)))),
    };
  };
  const done = linesDone(marks);
  const won = [...done.rows, ...done.cols].every(Boolean);

  const open = (next: number) => {
    setIndex(next);
    setMarks(blank(next));
  };
  const press = (square: number, mark: Mark) => {
    if (won) return;
    const next = marks.with(square, marks[square] === mark ? "" : mark);
    setMarks(next);
    const { rows, cols } = linesDone(next);
    if ([...rows, ...cols].every(Boolean)) setSolved(new Set(solved).add(index));
  };

  const clue = (runs: readonly number[], finished: boolean, down: boolean) => (
    <span className={cn("flex gap-1 text-[0.65rem] leading-none tabular-nums sm:text-sm", down ? "flex-col items-center justify-end pb-1" : "items-center justify-end pr-1.5", finished ? "text-muted-foreground/60 line-through" : "font-semibold")}>
      {runs.map((run, at) => (
        <span key={at}>{run}</span>
      ))}
    </span>
  );

  return (
    <GameLayout
      status={won ? `${name}! You solved it` : "Which squares are filled?"}
      stats={[["Puzzle", `${index + 1} of ${PICTURES.length}`], ["Solved", solved.size]]}
      over={won}
      onRestart={() => open(won ? (index + 1) % PICTURES.length : index)}
      restartLabel="Clear the grid"
      options={
        <>
          <Choice label="Press to" value={tool} onChange={setTool} options={[["fill", "Fill"], ["cross", "Cross"]]} />
          <div>
            <p className="meta mb-2">Puzzle</p>
            <div className="flex flex-wrap gap-1.5">
              {PICTURES.map((picture, at) => (
                <button key={picture.name} type="button" className="chip min-w-10 justify-center" aria-pressed={at === index} aria-label={`Puzzle ${at + 1}, ${picture.size} by ${picture.size}${solved.has(at) ? ", solved" : ""}`} onClick={() => open(at)}>
                  {solved.has(at) ? "✓" : at + 1}
                </button>
              ))}
            </div>
          </div>
        </>
      }
    >
      <div data-grid className={cn("mx-auto grid", size === 5 ? "max-w-[min(24rem,var(--board))]" : "max-w-(--board)")} style={{ gridTemplateColumns: `auto repeat(${size}, 1fr)` }}>
        <span />
        {clues.cols.map((runs, col) => (
          <span key={`c${col}`} className="contents">
            {clue(runs, done.cols[col], true)}
          </span>
        ))}
        {marks.map((mark, square) => {
          const row = Math.floor(square / size);
          const col = square % size;
          const { onKeyDown, ...nav } = cell(square);
          return (
            <span key={square} className="contents">
              {col === 0 && clue(clues.rows[row], done.rows[row], false)}
              <button
                type="button"
                {...nav}
                aria-label={`Row ${row + 1}, column ${col + 1}, ${mark === "fill" ? "filled" : mark === "cross" ? "crossed out" : "empty"}. Row clue ${clues.rows[row].join(" ")}, column clue ${clues.cols[col].join(" ")}`}
                onClick={() => press(square, tool)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  press(square, "cross");
                }}
                onKeyDown={(event) => {
                  if (event.key.toLowerCase() === "x") press(square, "cross");
                  else onKeyDown(event);
                }}
                className={cn(
                  "grid aspect-square touch-manipulation place-items-center border-t border-l border-border text-muted-foreground focus-visible:z-10",
                  col === size - 1 && "border-r",
                  row === size - 1 && "border-b",
                  col % 5 === 0 && "border-l-foreground",
                  row % 5 === 0 && "border-t-foreground",
                  mark === "fill" ? (won ? "bg-signal" : "bg-foreground") : "bg-card hover:bg-muted",
                )}
              >
                {mark === "cross" && !won ? "×" : ""}
              </button>
            </span>
          );
        })}
      </div>
    </GameLayout>
  );
}
