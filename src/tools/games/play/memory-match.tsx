"use client";

import { useState } from "react";
import { Anchor, Apple, Bell, Bike, Bird, Cake, Camera, Cat, Cloud, Crown, Fish, Flower2, Gem, Heart, Key, Leaf, Moon, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, ModeChoice, useBest, useDelayed, useGridNav, type GameProps, type Mode } from "../kit";
import { shuffle } from "../logic/random";

const PICTURES = { Anchor, Apple, Bell, Bike, Bird, Cake, Camera, Cat, Cloud, Crown, Fish, Flower: Flower2, Gem, Heart, Key, Leaf, Moon, Rocket };
type Name = keyof typeof PICTURES;
const NAMES = Object.keys(PICTURES) as Name[];
const PAINT = ["text-chart-1", "text-chart-3", "text-chart-4", "text-chart-5", "text-foreground"];

const deal = (count: number) => shuffle(shuffle(NAMES).slice(0, count / 2).flatMap((name) => [name, name]));

export default function MemoryMatch({ slug }: GameProps) {
  const [count, setCount] = useState(16);
  const [mode, setMode] = useState<Mode>("computer");
  const [cards, setCards] = useState(() => deal(16));
  const [shown, setShown] = useState<number[]>([]);
  /** Who found each card: player 0 or 1. */
  const [owners, setOwners] = useState<Record<number, number>>({});
  const [turns, setTurns] = useState(0);
  const [player, setPlayer] = useState(0);
  const [best, report] = useBest(`${slug}-${count}`, "lower");
  const cols = count === 36 ? 6 : 4;
  const { cell } = useGridNav(cols, count);

  const pairs = (who: number) => Object.values(owners).filter((owner) => owner === who).length / 2;
  const over = Object.keys(owners).length === count;
  const two = mode === "friend";

  const restart = (nextCount = count, nextMode = mode) => {
    setCount(nextCount);
    setMode(nextMode);
    setCards(deal(nextCount));
    setShown([]);
    setOwners({});
    setTurns(0);
    setPlayer(0);
  };

  const turn = (index: number) => {
    if (shown.length === 2 || shown.includes(index) || index in owners) return;
    if (shown.length === 0) return setShown([index]);
    const [first] = shown;
    setTurns(turns + 1);
    if (cards[first] !== cards[index]) return setShown([first, index]);
    const next = { ...owners, [first]: player, [index]: player };
    setOwners(next);
    setShown([]);
    if (Object.keys(next).length === count && !two) report(turns + 1);
  };
  // Leave a wrong pair open long enough to remember it.
  useDelayed(shown.length === 2 ? turns : null, 900, () => {
    setShown([]);
    if (two) setPlayer(1 - player);
  });

  const status = () => {
    if (over && !two) return `All pairs in ${turns} turns. You win!`;
    if (over) return pairs(0) === pairs(1) ? "It's a draw" : `Player ${pairs(0) > pairs(1) ? 1 : 2} wins!`;
    if (shown.length === 2) return "Not a pair";
    return two ? `Player ${player + 1}'s turn` : "Find the pairs";
  };

  return (
    <GameLayout
      status={status()}
      stats={two ? [["Player 1", pairs(0)], ["Player 2", pairs(1)]] : [["Pairs", `${pairs(0)} of ${count / 2}`], ["Turns", turns], ["Best", best ?? "–"]]}
      over={over}
      onRestart={() => restart()}
      options={
        <>
          <ModeChoice value={mode} onChange={(next) => restart(count, next)} />
          <Choice label="Cards" value={count} onChange={(next) => restart(next)} options={[[12, "12"], [16, "16"], [36, "36"]]} />
        </>
      }
    >
      <div data-grid className="mx-auto grid max-w-[min(32rem,max(20rem,100svh-19rem))] gap-1.5 sm:gap-2.5" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {cards.map((name, index) => {
          const open = shown.includes(index) || index in owners;
          const Picture = PICTURES[name];
          return (
            <button
              key={index}
              type="button"
              {...cell(index)}
              aria-label={`Card ${index + 1}${open ? `, ${name}` : ", face down"}`}
              onClick={() => turn(index)}
              className="aspect-square touch-manipulation [perspective:600px]"
            >
              <span className={cn("relative block size-full transition-transform duration-300 [transform-style:preserve-3d]", open && "[transform:rotateY(180deg)]")}>
                <span className="absolute inset-0 rounded-md border border-border bg-foreground [backface-visibility:hidden] [background-image:radial-gradient(color-mix(in_srgb,var(--background)_30%,transparent)_1.5px,transparent_1.5px)] [background-size:12px_12px]" />
                <span className={cn("absolute inset-0 grid place-items-center rounded-md border-2 bg-card [backface-visibility:hidden] [transform:rotateY(180deg)]", index in owners ? (two && owners[index] === 1 ? "border-chart-5" : "border-chart-3") : "border-border", PAINT[NAMES.indexOf(name) % PAINT.length])}>
                  {/* Only mounted when open, so the answer is not sitting in the page. */}
                  {open && <Picture aria-hidden className="size-1/2" strokeWidth={1.75} />}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </GameLayout>
  );
}
