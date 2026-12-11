"use client";

import { useState, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import { Choice, formatTime, GameLayout, useBest, useGridNav, useTicker, type GameProps } from "../kit";
import { shuffle } from "../logic/random";
import { THEMES, type Theme } from "../logic/words";
import { lineBetween, makeWordSearch } from "../logic/wordsearch";

const WORDS = 8;
const SIZE = 11;
const THEME_OPTIONS = (Object.keys(THEMES) as Theme[]).map((theme) => [theme, theme[0].toUpperCase() + theme.slice(1)] as const);

const fresh = (theme: Theme) => {
  const words = shuffle(THEMES[theme]).slice(0, WORDS);
  return { words, ...makeWordSearch(words, SIZE), found: {} as Record<string, number[]> };
};

export default function WordSearch({ slug }: GameProps) {
  const [theme, setTheme] = useState<Theme>("animals");
  const [game, setGame] = useState(() => fresh("animals"));
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [best, report] = useBest(slug, "lower");
  const { words, size, letters, found } = game;
  const { cell } = useGridNav(size, size * size);

  const won = words.every((word) => found[word]);
  useTicker(!won, 1000, () => setSeconds((old) => old + 1));

  const restart = (next = theme) => {
    setTheme(next);
    setGame(fresh(next));
    setStart(null);
    setEnd(null);
    setSeconds(0);
  };

  const line = start === null ? [] : lineBetween(start, end ?? start, size);
  const marked = new Set(line);
  const done = new Set(Object.values(found).flat());

  const check = (from: number, to: number) => {
    const squares = lineBetween(from, to, size);
    const text = squares.map((square) => letters[square]).join("");
    const word = words.find((option) => option === text || option === [...text].reverse().join(""));
    if (!word || found[word]) return;
    const next = { ...found, [word]: squares };
    setGame({ ...game, found: next });
    if (words.every((option) => next[option])) report(seconds);
  };
  /** First press marks one end, the second press the other. */
  const press = (square: number) => {
    if (won) return;
    if (start === null) return setStart(square);
    if (start !== square) check(start, square);
    setStart(null);
    setEnd(null);
  };

  const squareAt = (event: PointerEvent) => {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-cell]");
    return target ? Number(target.dataset.cell) : null;
  };

  return (
    <GameLayout
      status={won ? `All found in ${formatTime(seconds)}. You win!` : start !== null && !dragging ? "Now press the last letter" : "Find the words"}
      stats={[["Found", `${Object.keys(found).length} of ${words.length}`], ["Time", formatTime(seconds)], ["Best", best === null ? "–" : formatTime(best)]]}
      over={won}
      onRestart={() => restart()}
      restartLabel="New puzzle"
      options={<Choice label="Theme" value={theme} onChange={restart} options={THEME_OPTIONS} />}
    >
      <div
        data-grid
        className="mx-auto grid max-w-[min(34rem,max(20rem,100svh-19rem))] touch-none rounded-[var(--radius)] border border-border bg-card p-1.5 sm:p-3"
        style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}
        onPointerMove={(event) => {
          if (event.buttons === 0 || start === null) return;
          const square = squareAt(event);
          if (square === null || square === (end ?? start)) return;
          setDragging(true);
          setEnd(square);
        }}
        onPointerUp={() => {
          if (!dragging || start === null) return;
          check(start, end ?? start);
          setDragging(false);
          setStart(null);
          setEnd(null);
        }}
      >
        {letters.map((letter, square) => (
          <button
            key={square}
            type="button"
            {...cell(square)}
            aria-label={`${letter}, row ${Math.floor(square / size) + 1}, column ${(square % size) + 1}${done.has(square) ? ", found" : ""}`}
            aria-pressed={marked.has(square)}
            onPointerDown={(event) => {
              // Let the pointer report the letters it passes over.
              if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
              press(square);
            }}
            onClick={(event) => {
              if (event.detail === 0) press(square);
            }}
            className={cn(
              "grid aspect-square place-items-center rounded-sm font-mono text-base font-medium uppercase sm:text-xl",
              done.has(square) && "bg-chart-3/30",
              marked.has(square) && "bg-foreground text-background",
            )}
          >
            {letter}
          </button>
        ))}
      </div>
      <ul aria-label="Words to find" className="mx-auto mt-4 grid max-w-[min(34rem,max(20rem,100svh-19rem))] grid-cols-3 gap-x-4 gap-y-1 font-medium sm:grid-cols-4">
        {words.map((word) => (
          <li key={word} className={cn("capitalize", found[word] && "text-muted-foreground line-through")}>
            {word}
            {found[word] && <span className="sr-only"> found</span>}
          </li>
        ))}
      </ul>
    </GameLayout>
  );
}
