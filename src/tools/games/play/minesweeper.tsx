"use client";

import { useState } from "react";
import { Bomb, Flag } from "lucide-react";
import { cn } from "@/lib/utils";
import { Choice, formatTime, GameLayout, useBest, useGridNav, useTicker, type GameProps } from "../kit";
import { layMines, minesNear, openFrom, type MineField } from "../logic/grids";

const LEVELS = {
  easy: { label: "Easy", cols: 9, rows: 9, mines: 10 },
  medium: { label: "Medium", cols: 12, rows: 14, mines: 28 },
  hard: { label: "Hard", cols: 14, rows: 22, mines: 58 },
} as const;
type Level = keyof typeof LEVELS;

const NUMBERS = ["", "text-chart-5", "text-chart-3", "text-chart-1", "text-foreground", "text-elevated", "text-caution", "text-muted-foreground", "text-foreground"];
const fresh = { field: null as MineField | null, opened: new Set<number>(), flagged: new Set<number>() };

export default function Minesweeper({ slug }: GameProps) {
  const [level, setLevel] = useState<Level>("easy");
  const [game, setGame] = useState(fresh);
  const [seconds, setSeconds] = useState(0);
  const [flagging, setFlagging] = useState(0);
  const [best, report] = useBest(`${slug}-${level}`, "lower");
  const { cols, rows, mines } = LEVELS[level];
  const { cell } = useGridNav(cols, cols * rows);

  const { field, opened, flagged } = game;
  const lost = field !== null && [...opened].some((square) => field.mines.has(square));
  const won = field !== null && !lost && opened.size === cols * rows - mines;
  const over = lost || won;
  useTicker(field !== null && !over, 1000, () => setSeconds((old) => old + 1));

  const restart = (next = level) => {
    setLevel(next);
    setGame(fresh);
    setSeconds(0);
  };

  const open = (square: number) => {
    if (over || flagged.has(square) || opened.has(square)) return;
    const laid = field ?? layMines(cols, rows, mines, square);
    const next = openFrom(laid, opened, flagged, square);
    setGame({ field: laid, opened: next, flagged });
    if (!laid.mines.has(square) && next.size === cols * rows - mines) report(seconds);
  };
  const flag = (square: number) => {
    if (over || opened.has(square)) return;
    const next = new Set(flagged);
    if (!next.delete(square)) next.add(square);
    setGame({ ...game, flagged: next });
  };

  return (
    <GameLayout
      status={won ? `Field cleared in ${formatTime(seconds)}. You win!` : lost ? "Boom! You hit a mine" : field ? "Open every safe square" : "Open any square to begin"}
      stats={[["Mines left", mines - flagged.size], ["Time", formatTime(seconds)], ["Best", best === null ? "–" : formatTime(best)]]}
      over={over}
      onRestart={() => restart()}
      options={
        <>
          <Choice label="Press to" value={flagging} onChange={setFlagging} options={[[0, "Open"], [1, "Flag"]]} />
          <Choice label="Level" value={level} onChange={restart} options={(Object.keys(LEVELS) as Level[]).map((id) => [id, LEVELS[id].label] as const)} />
        </>
      }
    >
      <div data-grid className="mx-auto grid gap-px overflow-hidden rounded-md border border-border bg-border" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, maxWidth: `min(${cols * 2.5}rem, 100%)` }}>
        {Array.from({ length: cols * rows }, (_, square) => {
          const isOpen = opened.has(square);
          const mined = over && (field?.mines.has(square) ?? false);
          const near = isOpen && field && !mined ? minesNear(field, square) : 0;
          const label = isOpen ? (mined ? "mine" : near || "clear") : flagged.has(square) ? "flagged" : "closed";
          const { onKeyDown, ...nav } = cell(square);
          return (
            <button
              key={square}
              type="button"
              {...nav}
              aria-label={`Row ${Math.floor(square / cols) + 1}, column ${(square % cols) + 1}, ${label}`}
              onClick={() => (flagging ? flag(square) : open(square))}
              onContextMenu={(event) => {
                event.preventDefault();
                flag(square);
              }}
              onKeyDown={(event) => {
                if (event.key.toLowerCase() === "f") flag(square);
                else onKeyDown(event);
              }}
              className={cn(
                "grid aspect-square touch-manipulation place-items-center text-sm font-bold tabular-nums focus-visible:z-10 focus-visible:-outline-offset-2 sm:text-base",
                isOpen ? (mined ? "bg-signal text-signal-foreground" : "bg-background") : "bg-secondary hover:bg-muted-foreground/30",
                NUMBERS[near],
              )}
            >
              {mined ? <Bomb aria-hidden className="size-[60%]" /> : flagged.has(square) ? <Flag aria-hidden className="size-[60%] fill-signal text-signal" /> : near || ""}
            </button>
          );
        })}
      </div>
    </GameLayout>
  );
}
