"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, useBest, useDelayed, useGameKeys, type GameProps } from "../kit";

const TRIES = 5;
const SHORTEST_WAIT = 1200;
const LONGEST_WAIT = 4000;

type Phase = "idle" | "wait" | "go" | "early" | "result" | "over";

export default function ReactionTime({ slug }: GameProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [times, setTimes] = useState<number[]>([]);
  const [wait, setWait] = useState({ id: 0, ms: SHORTEST_WAIT });
  const [best, report] = useBest(slug, "lower");
  const shownAt = useRef(0);

  const average = times.length > 0 ? Math.round(times.reduce((sum, time) => sum + time, 0) / times.length) : null;

  useDelayed(phase === "wait" ? wait.id : null, wait.ms, () => {
    setPhase("go");
    // Time from the next painted frame, when the change is really on screen.
    shownAt.current = performance.now();
    requestAnimationFrame(() => (shownAt.current = performance.now()));
  });

  const begin = () => {
    setWait({ id: wait.id + 1, ms: SHORTEST_WAIT + Math.random() * (LONGEST_WAIT - SHORTEST_WAIT) });
    setPhase("wait");
  };
  const restart = () => {
    setTimes([]);
    begin();
  };

  const press = (at: number) => {
    if (phase === "wait") return setPhase("early");
    if (phase !== "go") return phase === "over" ? undefined : begin();
    const next = [...times, Math.max(Math.round(at - shownAt.current), 1)];
    setTimes(next);
    setPhase(next.length === TRIES ? "over" : "result");
    if (next.length === TRIES) report(Math.round(next.reduce((sum, time) => sum + time, 0) / TRIES));
  };
  useGameKeys((event) => {
    if (event.key !== " " && event.key !== "Enter") return false;
    if (!event.repeat) press(event.timeStamp);
    return true;
  });

  const texts: Record<Phase, [string, string]> = {
    idle: ["Press to start", "Then wait for the panel to change"],
    wait: ["Wait…", "Not yet"],
    go: ["Press!", "Now"],
    early: ["Too early", "Press to try again"],
    result: [`${times.at(-1)} ms`, "Press for the next one"],
    over: [`${average} ms`, "Your average"],
  };
  return (
    <GameLayout
      status={phase === "over" ? `Average ${average} ms${best !== null && average !== null && average <= best ? ". Your best so far!" : ""}` : "Press when the panel changes"}
      stats={[["Try", `${Math.min(times.length + 1, TRIES)} of ${TRIES}`], ["Average", average === null ? "–" : `${average} ms`], ["Best", best === null ? "–" : `${best} ms`]]}
      over={phase === "over"}
      onRestart={restart}
    >
      <button
        type="button"
        onPointerDown={(event) => press(event.timeStamp)}
        onKeyDown={(event) => {
          if (event.repeat || (event.key !== " " && event.key !== "Enter")) return;
          event.preventDefault();
          press(event.timeStamp);
        }}
        className={cn(
          "grid h-[min(26rem,var(--board-room))] in-data-full:h-(--board-room) w-full touch-manipulation place-content-center gap-2 rounded-[var(--radius)] border text-center",
          phase === "go" ? "border-chart-3 bg-chart-3 text-white" : phase === "early" ? "border-signal bg-signal text-signal-foreground" : phase === "wait" ? "border-foreground bg-foreground text-background" : "border-border bg-card",
        )}
      >
        <span aria-live="assertive" className="font-heading text-5xl font-semibold tracking-tight sm:text-7xl">
          {texts[phase][0]}
        </span>
        <span className="opacity-75">{texts[phase][1]}</span>
      </button>
      {times.length > 0 && <p className="mt-3 font-mono text-sm text-muted-foreground">{times.map((time) => `${time} ms`).join(" · ")}</p>}
    </GameLayout>
  );
}
