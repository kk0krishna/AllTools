"use client";

import { useRef, useState, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, useBest, useDelayed, useGridNav, type GameProps } from "../kit";
import { areBeside, clearedBy, dropGems, GEM_SIZE, hasGemMove, matchGems, newGems, swapGems, type Gem } from "../logic/tiles";

const MOVES = 25;
const GEM_POINTS = 10;
const SWIPE = 18;
const goalOf = (level: number) => 1500 + (level - 1) * 900;

/** A shape of its own for each kind, so colour is never the only difference. */
const SHAPES: { name: string; paint: string; path: string }[] = [
  { name: "ruby", paint: "#d21f2b", path: "M12 3l8 5v8l-8 5-8-5V8z" },
  { name: "emerald", paint: "#2f8f5a", path: "M5 5h14v14H5z" },
  { name: "sapphire", paint: "#3566c2", path: "M12 2.5L21.5 12 12 21.5 2.5 12z" },
  { name: "topaz", paint: "#e3a81f", path: "M12 3a9 9 0 1 0 .01 0" },
  { name: "amethyst", paint: "#8a55c4", path: "M12 3l9.5 17h-19z" },
  { name: "pearl", paint: "#e0782f", path: "M7 3h10l5 7-10 11L2 10z" },
];

interface Board {
  gems: readonly Gem[];
  /** Places about to be cleared, shown for a moment. */
  going: { cleared: ReadonlySet<number>; made: { at: number; gem: Gem }[] } | null;
  /** Clears in a row from one move: each is worth more. */
  chain: number;
}

const fresh = (): Board => ({ gems: newGems(), going: null, chain: 0 });

export default function GemSwap({ slug }: GameProps) {
  const [board, setBoard] = useState(fresh);
  const [chosen, setChosen] = useState<number | null>(null);
  const [refused, setRefused] = useState<readonly number[]>([]);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [moves, setMoves] = useState(MOVES);
  const [steps, setSteps] = useState(0);
  const [best, report] = useBest(slug);
  const start = useRef<{ at: number; x: number; y: number } | null>(null);
  const { cell, active } = useGridNav(GEM_SIZE, GEM_SIZE * GEM_SIZE, 27);

  const { gems, going } = board;
  const busy = going !== null;
  const over = !busy && moves === 0 && score < goalOf(level);

  const restart = () => {
    setBoard(fresh());
    setChosen(null);
    setScore(0);
    setLevel(1);
    setMoves(MOVES);
    setSteps(steps + 1);
  };

  const swap = (a: number, b: number) => {
    setChosen(null);
    if (busy || over || moves === 0 || !areBeside(a, b)) return;
    const next = swapGems(gems, a, b);
    const result = clearedBy(next, a, b);
    if (result.cleared.size === 0) {
      setRefused([a, b]);
      setSteps(steps + 1);
      return;
    }
    setMoves(moves - 1);
    setBoard({ gems: next, going: result, chain: 1 });
    setSteps(steps + 1);
  };
  useDelayed(refused.length > 0 ? `no${steps}` : null, 260, () => setRefused([]));

  // One beat to see what matched, then everything falls, and falling may match again.
  useDelayed(going ? `fall${steps}` : null, 300, () => {
    if (!going) return;
    const fallen = dropGems(gems, going.cleared, going.made);
    const next = matchGems(fallen);
    const total = score + going.cleared.size * GEM_POINTS * board.chain;
    setScore(total);
    setSteps(steps + 1);
    if (next.cleared.size > 0) return setBoard({ gems: fallen, going: next, chain: board.chain + 1 });
    const up = total >= goalOf(level);
    if (up) {
      setLevel(level + 1);
      setMoves(MOVES);
    } else if (moves === 0) report(total);
    setBoard({ gems: hasGemMove(fallen) ? fallen : newGems(), going: null, chain: 0 });
  });

  const press = (at: number) => {
    if (chosen === null) setChosen(at);
    else if (chosen === at) setChosen(null);
    else if (areBeside(chosen, at)) swap(chosen, at);
    else setChosen(at);
  };
  const swipe = (event: PointerEvent) => {
    if (!start.current) return;
    const { at, x, y } = start.current;
    const [dx, dy] = [event.clientX - x, event.clientY - y];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    start.current = null;
    const to = Math.abs(dx) > Math.abs(dy) ? at + Math.sign(dx) : at + Math.sign(dy) * GEM_SIZE;
    if (to >= 0 && to < gems.length) swap(at, to);
  };

  const status = over ? `Out of moves. You scored ${score}` : busy && board.chain > 1 ? `Chain ×${board.chain}!` : "Swap two gems to line up three";
  return (
    <GameLayout
      status={status}
      stats={[["Score", score], ["Goal", goalOf(level)], ["Moves", moves], ["Level", level], ["Best", Math.max(best ?? 0, score)]]}
      over={over}
      onRestart={restart}
    >
      <div
        data-grid
        onPointerMove={swipe}
        onPointerUp={() => (start.current = null)}
        onPointerCancel={() => (start.current = null)}
        className="relative mx-auto aspect-square max-w-(--board) touch-none overflow-hidden rounded-[var(--radius)] border border-border bg-card"
      >
        {gems.map((gem, at) => {
          const shape = SHAPES[gem.kind];
          const leaving = going?.cleared.has(at) ?? false;
          return (
            <button
              // Keyed by the gem, so it slides to its new place instead of changing on the spot.
              key={gem.id}
              type="button"
              {...cell(at)}
              aria-label={`${shape.name}${gem.power ? `, ${gem.power}` : ""}, row ${Math.floor(at / GEM_SIZE) + 1}, column ${(at % GEM_SIZE) + 1}`}
              aria-pressed={chosen === at}
              onPointerDown={(event) => {
                event.currentTarget.releasePointerCapture(event.pointerId);
                start.current = { at, x: event.clientX, y: event.clientY };
              }}
              onClick={() => press(at)}
              className="absolute top-0 left-0 size-[12.5%] p-[0.6%] transition-transform duration-200 ease-out outline-none"
              style={{ transform: `translate(${(at % GEM_SIZE) * 100}%, ${Math.floor(at / GEM_SIZE) * 100}%)` }}
            >
              <span className={cn("grid size-full animate-in place-items-center rounded-md duration-200 fade-in slide-in-from-top-6", chosen === at && "bg-foreground/15 ring-2 ring-signal", active === at && "in-focus-visible:ring-2 in-focus-visible:ring-signal", refused.includes(at) && "animate-pulse bg-signal/25")}>
                <svg aria-hidden viewBox="0 0 24 24" className={cn("size-[88%] transition duration-300", leaving && "scale-50 opacity-0")}>
                  {gem.power === "star" ? (
                    <path d="M12 1.5l3 7 7.5.6-5.700 4.900 1.800 7.300L12 17.300 5.400 21.300l1.800-7.300L1.500 9.100 9 8.500z" fill="#fff3c4" stroke={shape.paint} strokeWidth="2" strokeLinejoin="round" />
                  ) : (
                    <>
                      <path d={shape.path} fill={shape.paint} stroke="rgb(0 0 0 / 0.3)" strokeWidth="1" strokeLinejoin="round" />
                      <path d={shape.path} fill="#ffffff" opacity="0.28" transform="translate(5.4 4.600) scale(0.500)" />
                      {gem.power === "cross" && <path d="M12 4v16M4 12h16" stroke="#ffffff" strokeWidth="2.600" strokeLinecap="round" />}
                    </>
                  )}
                </svg>
              </span>
            </button>
          );
        })}
      </div>
    </GameLayout>
  );
}
