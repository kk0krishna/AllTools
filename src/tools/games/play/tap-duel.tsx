"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, useDelayed, useGameKeys, type GameProps } from "../kit";

const TARGET = 5;

type Phase = "idle" | "wait" | "go" | "point";

export default function TapDuel({}: GameProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [points, setPoints] = useState([0, 0]);
  const [round, setRound] = useState({ id: 0, ms: 2000 });
  const [last, setLast] = useState({ winner: 0, early: false });
  const champion = points.findIndex((count) => count === TARGET);
  const over = champion !== -1;

  const begin = () => {
    setRound({ id: round.id + 1, ms: 1500 + Math.random() * 3500 });
    setPhase("wait");
  };
  useDelayed(phase === "wait" ? `wait${round.id}` : null, round.ms, () => setPhase("go"));
  useDelayed(phase === "point" && !over ? `next${round.id}` : null, 1600, begin);

  const press = (player: 0 | 1) => {
    if (phase === "idle") return begin();
    if (phase !== "wait" && phase !== "go") return;
    const early = phase === "wait";
    const winner = early ? 1 - player : player;
    setLast({ winner, early });
    setPoints(points.map((count, index) => count + (index === winner ? 1 : 0)));
    setPhase("point");
  };
  useGameKeys((event) => {
    const player = { a: 0, l: 1 }[event.key.toLowerCase()];
    if (player === undefined) return false;
    if (!event.repeat) press(player as 0 | 1);
    return true;
  });

  const restart = () => {
    setPoints([0, 0]);
    begin();
  };

  const textFor = (player: number) => {
    if (over) return player === champion ? "You win!" : "Next time";
    if (phase === "idle") return "Press to start";
    if (phase === "wait") return "Wait…";
    if (phase === "go") return "Go!";
    if (player === last.winner) return last.early ? "They jumped. Your point" : "Your point!";
    return last.early ? "Too early" : "Too slow";
  };

  return (
    <GameLayout
      status={over ? `Player ${champion + 1} wins!` : phase === "point" ? `Point to player ${last.winner + 1}` : phase === "go" ? "Go!" : "First to five"}
      stats={[["Player 1", points[0]], ["Player 2", points[1]]]}
      over={over}
      onRestart={restart}
      restartLabel={phase === "idle" ? "Start" : "Restart"}
    >
      <div className="grid h-[min(34rem,var(--board-room))] in-data-full:h-(--board-room) grid-rows-2 gap-2">
        {([0, 1] as const).map((player) => (
          <button
            key={player}
            type="button"
            aria-label={`Player ${player + 1}: ${textFor(player)}`}
            onPointerDown={() => press(player)}
            onClick={(event) => {
              if (event.detail === 0) press(player);
            }}
            className={cn(
              "grid touch-none place-content-center gap-1 rounded-[var(--radius)] border text-center",
              // Across a table, player 1 reads from the far side on a phone.
              player === 0 && "pointer-coarse:rotate-180",
              phase === "go" ? "border-chart-3 bg-chart-3 text-white" : (phase === "point" || over) && last.winner === player ? "border-foreground bg-foreground text-background" : "border-border bg-card",
            )}
          >
            <span className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">{textFor(player)}</span>
            <span className="text-sm opacity-75">
              Player {player + 1} · {points[player]} {points[player] === 1 ? "point" : "points"} · key {player === 0 ? "A" : "L"}
            </span>
          </button>
        ))}
      </div>
    </GameLayout>
  );
}
