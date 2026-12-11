"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, useBest, useDelayed, useGridNav, type GameProps } from "../kit";
import { chooseShot, isBeaten, isHit, placeFleet, SEA, sunkShips, type Fleet } from "../logic/ships";

const newBattle = () => ({ mine: placeFleet(), theirs: placeFleet(), myShots: new Set<number>(), theirShots: new Set<number>(), myTurn: true });

interface SeaProps {
  title: string;
  fleet: Fleet;
  shots: ReadonlySet<number>;
  /** Show ships that have not been hit. */
  open: boolean;
  onFire?: (square: number) => void;
}

function Sea({ title, fleet, shots, open, onFire }: SeaProps) {
  const { cell } = useGridNav(SEA, SEA * SEA);
  const sunk = new Set(sunkShips(fleet, shots).flat());
  return (
    <div className="min-w-0">
      <p className="meta mb-2">
        {title} · {fleet.length - sunkShips(fleet, shots).length} afloat
      </p>
      <div data-grid className="grid grid-cols-10 gap-px overflow-hidden rounded-md border border-border bg-border">
        {Array.from({ length: SEA * SEA }, (_, square) => {
          const shot = shots.has(square);
          const ship = isHit(fleet, square);
          const label = `${"ABCDEFGHIJ"[Math.floor(square / SEA)]}${(square % SEA) + 1}`;
          const state = !shot ? (open && ship ? "your ship" : "") : sunk.has(square) ? "sunk" : ship ? "hit" : "miss";
          const look = cn(
            "grid aspect-square place-items-center text-[0.7rem] leading-none font-bold sm:text-sm",
            sunk.has(square) ? "bg-foreground text-background" : shot && ship ? "bg-signal text-signal-foreground" : open && ship ? "bg-muted-foreground" : "bg-card",
          );
          const mark = shot ? (ship ? "✕" : "•") : "";
          if (!onFire) {
            return (
              <span key={square} className={look}>
                <span aria-hidden>{mark}</span>
              </span>
            );
          }
          return (
            <button
              key={square}
              type="button"
              {...cell(square)}
              aria-label={`${label}${state ? `, ${state}` : ""}`}
              onClick={() => onFire(square)}
              className={cn(look, "touch-manipulation focus-visible:z-10 focus-visible:-outline-offset-2", !shot && "cursor-crosshair hover:bg-chart-5/30")}
            >
              {mark}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function SeaBattle({ slug }: GameProps) {
  const [battle, setBattle] = useState(newBattle);
  const [news, setNews] = useState("Your turn. Fire at the enemy sea");
  const [best, report] = useBest(slug, "lower");
  const { mine, theirs, myShots, theirShots, myTurn } = battle;
  const won = isBeaten(theirs, myShots);
  const lost = isBeaten(mine, theirShots);
  const over = won || lost;

  const fire = (square: number) => {
    if (over || !myTurn || myShots.has(square)) return;
    const shots = new Set(myShots).add(square);
    const sank = sunkShips(theirs, shots).length > sunkShips(theirs, myShots).length;
    setNews(sank ? "You sank a ship!" : isHit(theirs, square) ? "Hit!" : "Miss");
    setBattle({ ...battle, myShots: shots, myTurn: false });
    if (isBeaten(theirs, shots)) report(shots.size);
  };

  useDelayed(!myTurn && !over ? myShots.size : null, 550, () => {
    const square = chooseShot(mine, theirShots);
    const shots = new Set(theirShots).add(square);
    const sank = sunkShips(mine, shots).length > sunkShips(mine, theirShots).length;
    setNews(`The enemy ${sank ? "sank one of your ships" : isHit(mine, square) ? "hit you" : "missed"}. Your turn`);
    setBattle({ ...battle, theirShots: shots, myTurn: true });
  });

  return (
    <GameLayout
      status={won ? `You win in ${myShots.size} shots!` : lost ? "Your fleet is sunk. The computer wins" : news}
      stats={[["Your shots", myShots.size], ["Fewest to win", best ?? "–"]]}
      over={over}
      onRestart={() => {
        setBattle(newBattle());
        setNews("Your turn. Fire at the enemy sea");
      }}
      options={
        <button type="button" className="chip disabled:opacity-40" disabled={myShots.size > 0} onClick={() => setBattle({ ...battle, mine: placeFleet() })}>
          Shuffle my ships
        </button>
      }
    >
      <div className="mx-auto grid max-w-(--wide) gap-6 sm:grid-cols-2">
        <Sea title="Enemy sea" fleet={theirs} shots={myShots} open={over} onFire={fire} />
        <Sea title="Your sea" fleet={mine} shots={theirShots} open />
      </div>
    </GameLayout>
  );
}
