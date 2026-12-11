"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, ModeChoice, useBest, useGameKeys, type GameProps, type Mode } from "../kit";
import { randomInt } from "../logic/random";
import { BONUS, BONUS_AT, CATEGORIES, scoreDice, totalOf, UPPER } from "../logic/tiles";
import { Die } from "./die";

const ROLLS = 3;
const blank = () => Array<number | null>(CATEGORIES.length).fill(null);
const HELP = ["", "", "", "", "", "", "Sum of all dice", "Sum of all dice", "25", "30", "40", "50", "Sum of all dice"];

export default function YachtDice({ slug }: GameProps) {
  const [mode, setMode] = useState<Mode>("computer");
  const [cards, setCards] = useState(() => [blank(), blank()]);
  const [player, setPlayer] = useState(0);
  const [dice, setDice] = useState([1, 2, 3, 4, 5]);
  const [kept, setKept] = useState<boolean[]>([false, false, false, false, false]);
  const [left, setLeft] = useState(ROLLS);
  const [best, report] = useBest(slug);

  const two = mode === "friend";
  const card = cards[player];
  const totals = cards.map((scores) => totalOf(scores));
  const over = (two ? cards : [cards[0]]).every((scores) => scores.every((score) => score !== null));
  const rolled = left < ROLLS;

  const restart = (next = mode) => {
    setMode(next);
    setCards([blank(), blank()]);
    setPlayer(0);
    setKept([false, false, false, false, false]);
    setLeft(ROLLS);
  };
  const roll = () => {
    if (left === 0 || over) return;
    setDice(dice.map((die, i) => (kept[i] ? die : 1 + randomInt(6))));
    setLeft(left - 1);
  };
  const keep = (index: number) => {
    if (rolled && left > 0) setKept(kept.map((own, i) => (i === index ? !own : own)));
  };
  const score = (category: number) => {
    if (!rolled || card[category] !== null) return;
    const next = cards.map((scores, who) => (who === player ? scores.with(category, scoreDice(dice, category)) : scores));
    setCards(next);
    setKept([false, false, false, false, false]);
    setLeft(ROLLS);
    if (two) setPlayer(1 - player);
    else if (next[0].every((own) => own !== null)) report(totalOf(next[0]).total);
  };

  useGameKeys((event) => {
    const index = Number(event.key) - 1;
    if (event.key.toLowerCase() === "r" || event.key === " ") roll();
    else if (index >= 0 && index < 5) keep(index);
    else return false;
    return true;
  });

  const status = () => {
    if (over && !two) return `Finished with ${totals[0].total} points`;
    if (over) return totals[0].total === totals[1].total ? "It's a draw" : `Player ${totals[0].total > totals[1].total ? 1 : 2} wins!`;
    const who = two ? `Player ${player + 1}: ` : "";
    if (!rolled) return `${who}roll the dice`;
    return left > 0 ? `${who}keep some and roll again, or choose a score` : `${who}choose a score`;
  };

  const row = (category: number) => {
    const open = rolled && card[category] === null && !over;
    return (
      <tr key={category} className="border-b border-border last:border-0">
        <th scope="row" className="py-0 text-left font-medium">
          <button type="button" aria-disabled={!open} onClick={() => score(category)} className={cn("flex min-h-10 w-full items-center justify-between gap-2 px-2 text-left", open && "hover:bg-muted")}>
            <span>
              {CATEGORIES[category]}
              {HELP[category] && <span className="ml-1.5 text-xs font-normal text-muted-foreground max-sm:hidden">{HELP[category]}</span>}
            </span>
            {open && <span className="rounded-full bg-chart-3/20 px-2 text-sm tabular-nums">+{scoreDice(dice, category)}</span>}
          </button>
        </th>
        {(two ? cards : [cards[0]]).map((scores, who) => (
          <td key={who} className={cn("w-14 text-center font-semibold tabular-nums", who === player && two && "bg-muted/60")}>
            {scores[category] ?? ""}
          </td>
        ))}
      </tr>
    );
  };

  return (
    <GameLayout
      status={status()}
      stats={two ? [["Player 1", totals[0].total], ["Player 2", totals[1].total]] : [["Total", totals[0].total], ["Best", best ?? 0]]}
      over={over}
      onRestart={() => restart()}
      options={<ModeChoice value={mode} onChange={restart} />}
    >
      <div className="mx-auto max-w-xl">
        <div className="sticky top-12 z-2 rounded-[var(--radius)] border border-border bg-card p-3">
          <div className="flex justify-center gap-2 sm:gap-3">
            {dice.map((die, index) => (
              <button key={index} type="button" aria-label={`Die ${index + 1}, ${die}${kept[index] ? ", kept" : ""}`} aria-pressed={kept[index]} onClick={() => keep(index)} className={cn("rounded-[20%] transition-transform", kept[index] && "translate-y-1 ring-4 ring-signal", !rolled && "opacity-40")}>
                <Die key={`${left}-${die}`} value={die} className={cn("w-13 sm:w-16", rolled && !kept[index] && "animate-in duration-300 spin-in-90 zoom-in-75")} />
              </button>
            ))}
          </div>
          <button type="button" className="btn-flood mt-3 w-full justify-center disabled:opacity-40" data-variant="solid" disabled={left === 0 || over} onClick={roll}>
            {rolled ? `Roll again, ${left} left` : "Roll"}
          </button>
        </div>
        <table className="mt-3 w-full border-collapse overflow-hidden rounded-[var(--radius)] border border-border bg-card">
          <tbody>
            {CATEGORIES.slice(0, UPPER).map((_, category) => row(category))}
            <tr className="border-y-2 border-foreground/40 text-sm text-muted-foreground">
              <th scope="row" className="px-2 py-1.5 text-left font-normal">
                Bonus of {BONUS} at {BONUS_AT}
              </th>
              {(two ? totals : [totals[0]]).map(({ upper, bonus }, who) => (
                <td key={who} className="text-center tabular-nums">
                  {bonus || upper}
                </td>
              ))}
            </tr>
            {CATEGORIES.slice(UPPER).map((_, index) => row(index + UPPER))}
          </tbody>
        </table>
      </div>
    </GameLayout>
  );
}
