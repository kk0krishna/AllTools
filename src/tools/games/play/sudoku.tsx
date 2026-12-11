"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Choice, formatTime, GameLayout, useBest, useGameKeys, useGridNav, useTicker, type GameProps } from "../kit";
import { conflicts, generate, PEERS } from "../logic/sudoku";

const DIGITS = [..."123456789"];
const GIVENS = [[42, "Easy"], [34, "Medium"], [28, "Hard"]] as const;

const fresh = (givens: number) => {
  const { puzzle, solution } = generate(givens);
  const given = [...puzzle].map((digit) => (digit === "." ? "" : digit));
  return { given, solution, values: given, notes: given.map(() => "") };
};

export default function Sudoku({ slug }: GameProps) {
  const [givens, setGivens] = useState<number>(GIVENS[0][0]);
  const [game, setGame] = useState(() => fresh(GIVENS[0][0]));
  const [seconds, setSeconds] = useState(0);
  const [noting, setNoting] = useState(false);
  const [best, report] = useBest(`${slug}-${givens}`, "lower");
  const { active, setActive, cell } = useGridNav(9, 81, 40);

  const { given, solution, values, notes } = game;
  const clashes = conflicts(values);
  const won = values.join("") === solution;
  useTicker(!won, 1000, () => setSeconds((old) => old + 1));

  const restart = (next = givens) => {
    setGivens(next);
    setGame(fresh(next));
    setSeconds(0);
  };

  const enter = (digit: string) => {
    if (won || given[active]) return;
    if (noting && digit) {
      const old = notes[active];
      const note = old.includes(digit) ? old.replace(digit, "") : [...old, digit].sort().join("");
      setGame({ ...game, values: values.with(active, ""), notes: notes.with(active, note) });
      return;
    }
    const nextValues = values.with(active, values[active] === digit ? "" : digit);
    // A digit that is placed no longer fits in the notes around it.
    const nextNotes = notes.map((note, square) => (square === active ? "" : digit && PEERS[active].includes(square) ? note.replace(digit, "") : note));
    setGame({ ...game, values: nextValues, notes: nextNotes });
    if (nextValues.join("") === solution) report(seconds);
  };

  useGameKeys((event) => {
    if (DIGITS.includes(event.key)) enter(event.key);
    else if (event.key === "Backspace" || event.key === "Delete" || event.key === "0") enter("");
    else if (event.key.toLowerCase() === "n") setNoting(!noting);
    else return false;
    return true;
  });

  return (
    <GameLayout
      status={won ? `Solved in ${formatTime(seconds)}. You win!` : clashes.size > 0 ? "Some digits clash" : "Fill the grid"}
      stats={[["Time", formatTime(seconds)], ["Left", values.filter((value) => !value).length], ["Best", best === null ? "–" : formatTime(best)]]}
      over={won}
      onRestart={() => restart()}
      restartLabel="New puzzle"
      options={
        <>
          <Choice label="Level" value={givens} onChange={restart} options={GIVENS} />
          <button type="button" className="chip" onClick={() => setGame({ ...game, values: given, notes: given.map(() => "") })}>
            Clear my digits
          </button>
        </>
      }
    >
      <div data-grid className="mx-auto grid max-w-[min(32rem,max(18rem,100svh-23rem))] grid-cols-9 overflow-hidden rounded-[var(--radius)] border-2 border-foreground bg-card">
        {values.map((value, square) => {
          const row = Math.floor(square / 9);
          const col = square % 9;
          const related = PEERS[active].includes(square);
          return (
            <button
              key={square}
              type="button"
              {...cell(square)}
              onClick={() => setActive(square)}
              aria-label={`Row ${row + 1}, column ${col + 1}, ${value || "empty"}${given[square] ? ", given" : ""}${clashes.has(square) ? ", clashes" : ""}`}
              className={cn(
                "grid aspect-square touch-manipulation place-items-center border-border text-lg tabular-nums focus-visible:-outline-offset-2 sm:text-2xl",
                col < 8 && (col % 3 === 2 ? "border-r-2 border-r-foreground" : "border-r"),
                row < 8 && (row % 3 === 2 ? "border-b-2 border-b-foreground" : "border-b"),
                given[square] ? "font-bold" : "text-chart-5",
                related && "bg-muted/60",
                value && value === values[active] && "bg-muted",
                square === active && "bg-chart-4/35",
                clashes.has(square) && "text-destructive",
              )}
            >
              {value ||
                (notes[square] && (
                  <span className="grid size-full grid-cols-3 p-px text-[0.5rem] leading-none text-muted-foreground sm:text-[0.7rem]">
                    {DIGITS.map((digit) => (
                      <span key={digit} className="grid place-items-center">
                        {notes[square].includes(digit) ? digit : ""}
                      </span>
                    ))}
                  </span>
                ))}
            </button>
          );
        })}
      </div>
      <div className="mx-auto mt-4 grid max-w-[min(32rem,max(18rem,100svh-23rem))] grid-cols-6 gap-1.5 sm:grid-cols-[repeat(9,1fr)_1.5fr_1.5fr]">
        {DIGITS.map((digit) => (
          <button key={digit} type="button" aria-label={`Enter ${digit}`} className="icon-button h-12! w-full! bg-card text-xl font-semibold" onClick={() => enter(digit)}>
            {digit}
          </button>
        ))}
        <button type="button" className="icon-button h-12! w-full! bg-card text-xs font-semibold" onClick={() => enter("")}>
          Clear
        </button>
        <button
          type="button"
          aria-pressed={noting}
          className={cn("icon-button h-12! w-full! text-xs font-semibold", noting ? "bg-foreground text-background" : "bg-card")}
          onClick={() => setNoting(!noting)}
        >
          Notes
        </button>
      </div>
    </GameLayout>
  );
}
