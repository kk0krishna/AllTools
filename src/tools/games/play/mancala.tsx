"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, ModeChoice, useDelayed, useGridNav, type GameProps, type Mode } from "../kit";
import { choosePit, lead, legalPits, newMancala, pitsOf, sow } from "../logic/mancala";

const MOST_DRAWN = 12;

/** Up to twelve stones are drawn; the number always tells the full count. */
function Stones({ count }: { count: number }) {
  return (
    <span aria-hidden className="flex max-w-full flex-wrap content-center justify-center gap-0.5 p-1">
      {Array.from({ length: Math.min(count, MOST_DRAWN) }, (_, index) => (
        <span key={index} className={cn("size-2 rounded-full shadow-sm sm:size-2.5", ["bg-chart-1", "bg-chart-3", "bg-chart-4", "bg-chart-5"][index % 4])} />
      ))}
    </span>
  );
}

export default function Mancala({}: GameProps) {
  const [game, setGame] = useState(newMancala);
  const [turns, setTurns] = useState(0);
  const [mode, setMode] = useState<Mode>("computer");
  const [depth, setDepth] = useState(4);
  const [extra, setExtra] = useState(false);
  const { cell } = useGridNav(6, 12, 6);

  const thinking = !game.over && mode === "computer" && game.turn === 1;
  const legal = legalPits(game);
  const names = mode === "computer" ? ["You", "Computer"] : ["Bottom", "Top"];

  const restart = () => {
    setGame(newMancala());
    setTurns(turns + 1);
    setExtra(false);
  };
  const play = (pit: number) => {
    const next = sow(game, pit);
    setGame(next);
    setTurns(turns + 1);
    setExtra(!next.over && next.turn === game.turn);
  };
  useDelayed(thinking ? turns : null, 900, () => play(choosePit(game, depth)));

  const status = () => {
    const margin = lead(game, 0);
    if (game.over && margin === 0) return "It's a draw";
    if (game.over) return mode === "computer" ? (margin > 0 ? "You win!" : "The computer wins") : `${names[margin > 0 ? 0 : 1]} player wins!`;
    const who = mode === "computer" ? (thinking ? "The computer is thinking…" : "Your turn") : `${names[game.turn]} player's turn`;
    return extra ? `Another turn! ${who}` : who;
  };

  // The top row runs right to left, so stones travel anticlockwise round the board.
  const shown = [...pitsOf(1).reverse(), ...pitsOf(0)];
  const store = (pit: number, label: string) => (
    <div className={cn("grid min-h-28 grid-rows-[auto_1fr] place-items-center rounded-full border border-black/20 bg-black/20 px-1 py-4 text-white", game.last === pit && "ring-2 ring-signal")}>
      <span className="font-heading text-2xl font-semibold tabular-nums">{game.pits[pit]}</span>
      <Stones count={game.pits[pit]} />
      <span className="sr-only">in the store of {label}</span>
    </div>
  );

  return (
    <GameLayout
      status={status()}
      stats={[[names[0], game.pits[6]], [names[1], game.pits[13]]]}
      over={game.over}
      onRestart={restart}
      options={
        <>
          <ModeChoice
            value={mode}
            onChange={(next) => {
              setMode(next);
              restart();
            }}
          />
          {mode === "computer" && <Choice label="Computer" value={depth} onChange={setDepth} options={[[1, "Easy"], [4, "Medium"], [8, "Hard"]]} />}
        </>
      }
    >
      <div className="mx-auto grid max-w-(--wide) grid-cols-[2.6rem_1fr_2.6rem] gap-1.5 rounded-3xl bg-[#8a6543] p-2 sm:grid-cols-[4.5rem_1fr_4.5rem] sm:gap-3 sm:p-4">
        {store(13, names[1])}
        <div data-grid className="grid grid-cols-6 gap-1.5 sm:gap-3">
          {shown.map((pit, index) => {
            const open = !thinking && legal.includes(pit);
            return (
              <button
                key={pit}
                type="button"
                {...cell(index)}
                aria-label={`${names[pit > 6 ? 1 : 0]}, pit ${(pit % 7) + 1}, ${game.pits[pit]} stones`}
                aria-disabled={!open}
                onClick={() => open && play(pit)}
                className={cn(
                  "grid h-24 touch-manipulation grid-rows-[auto_1fr] place-items-center rounded-full border border-black/20 bg-black/20 py-2 text-white transition-colors sm:h-32",
                  open ? "border-white/70 hover:bg-black/40" : "opacity-80",
                  game.last === pit && "ring-2 ring-signal",
                )}
              >
                <span className="text-sm font-semibold tabular-nums">{game.pits[pit]}</span>
                <Stones count={game.pits[pit]} />
              </button>
            );
          })}
        </div>
        {store(6, names[0])}
      </div>
      <p className="mt-3 text-center text-sm text-muted-foreground">{mode === "computer" ? "Your pits are the bottom row and your store is on the right." : "The bottom player's store is on the right."}</p>
    </GameLayout>
  );
}
