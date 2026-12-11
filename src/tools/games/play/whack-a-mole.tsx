"use client";

import { useState } from "react";
import { Bomb } from "lucide-react";
import { cn } from "@/lib/utils";
import { GameLayout, useBest, useGameKeys, useTicker, type GameProps } from "../kit";
import { pick } from "../logic/random";

const SECONDS = 30;
const TICK_MS = 100;
const TICKS = (SECONDS * 1000) / TICK_MS;
const HOLES = 9;
const BOMB_CHANCE = 0.2;
const BOMB_COST = 3;
/** Holes in reading order for the keys 1 to 9 on a number pad, where 7 8 9 is the top row. */
const PAD = [6, 7, 8, 3, 4, 5, 0, 1, 2];

interface Visitor {
  kind: "mole" | "bomb";
  until: number;
  hit: boolean;
}

export default function WhackAMole({ slug }: GameProps) {
  const [tick, setTick] = useState(TICKS);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [holes, setHoles] = useState<Record<number, Visitor>>({});
  const [best, report] = useBest(slug);
  const over = !running && tick === 0;

  useTicker(running, TICK_MS, () => {
    const now = tick - 1;
    setTick(now);
    if (now === 0) {
      setRunning(false);
      setHoles({});
      report(score);
      return;
    }
    const stay = Object.fromEntries(Object.entries(holes).filter(([, visitor]) => visitor.until < now));
    const progress = 1 - now / TICKS;
    const free = Array.from({ length: HOLES }, (_, hole) => hole).filter((hole) => !(hole in stay));
    const most = progress < 0.4 ? 2 : 3;
    if (Object.keys(stay).length < most && Math.random() < 0.18 + progress * 0.15) {
      const kind = Math.random() < BOMB_CHANCE ? "bomb" : "mole";
      stay[pick(free)] = { kind, until: now - Math.round(13 - progress * 6), hit: false };
    }
    setHoles(stay);
  });

  const start = () => {
    setTick(TICKS);
    setScore(0);
    setHoles({});
    setRunning(true);
  };
  const hit = (hole: number) => {
    const visitor = holes[hole];
    if (!running || !visitor || visitor.hit) return;
    setScore(Math.max(score + (visitor.kind === "mole" ? 1 : -BOMB_COST), 0));
    // Stays a moment longer so the hit can be seen.
    setHoles({ ...holes, [hole]: { ...visitor, hit: true, until: tick - 3 } });
  };
  useGameKeys((event) => {
    const hole = PAD[Number(event.key) - 1];
    if (hole === undefined) return false;
    hit(hole);
    return true;
  });

  return (
    <GameLayout
      status={over ? `Time! You hit ${score}` : running ? "Hit the moles!" : "Thirty seconds. Ready?"}
      stats={[["Seconds", Math.ceil((tick * TICK_MS) / 1000)], ["Score", score], ["Best", best ?? 0]]}
      over={over}
      onRestart={start}
      restartLabel={running ? "Restart" : "Start"}
    >
      <div className="mx-auto grid max-w-(--board) grid-cols-3 gap-3">
        {Array.from({ length: HOLES }, (_, hole) => {
          const visitor = holes[hole];
          return (
            <button
              key={hole}
              type="button"
              aria-label={`Hole ${PAD.indexOf(hole) + 1}${visitor ? `, ${visitor.kind}` : ""}`}
              onPointerDown={() => hit(hole)}
              onClick={(event) => {
                if (event.detail === 0) hit(hole);
              }}
              className="relative aspect-square touch-manipulation overflow-hidden rounded-full border-4 border-border bg-muted shadow-[inset_0_10px_18px_rgb(0_0_0/0.25)]"
            >
              <span className={cn("absolute inset-x-[18%] top-[22%] h-full transition-transform duration-100", visitor && !visitor.hit ? "translate-y-0" : visitor ? "translate-y-[30%] opacity-60" : "translate-y-[110%]")}>
                {visitor?.kind === "bomb" ? (
                  <span className="grid aspect-square place-items-center rounded-full bg-foreground text-background">
                    <Bomb aria-hidden className="size-3/5" />
                  </span>
                ) : (
                  <span className="relative block size-full rounded-t-full bg-[#8a6543]">
                    <span className="absolute top-[24%] left-[26%] size-[12%] rounded-full bg-black" />
                    <span className="absolute top-[24%] right-[26%] size-[12%] rounded-full bg-black" />
                    <span className="absolute top-[38%] left-[38%] h-[14%] w-[24%] rounded-full bg-[#e6a5a0]" />
                  </span>
                )}
              </span>
              {visitor?.hit && <span className="absolute inset-0 grid place-items-center font-heading text-3xl font-bold text-signal">{visitor.kind === "mole" ? "+1" : `−${BOMB_COST}`}</span>}
            </button>
          );
        })}
      </div>
    </GameLayout>
  );
}
