"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, ModeChoice, useDelayed, useGameKeys, useGridNav, type GameProps, type Mode } from "../kit";
import { across, BAR, choosePlay, newBackgammon, nextSteps, pipCount, rollDice, takeStep, winnerOf, type Backgammon, type Side, type Step } from "../logic/backgammon";
import { Die } from "./die";

const PAINT = ["bg-[#fffaf0] border-[#b5a78a]", "bg-[#2a1c14] border-[#6b4a35]"];
const MOST_SHOWN = 5;
const remove = (dice: readonly number[], die: number) => dice.filter((_, i) => i !== dice.indexOf(die));

interface Turn {
  start: Backgammon;
  now: Backgammon;
  dice: number[];
  left: number[];
  done: Step[];
}

export default function BackgammonGame({}: GameProps) {
  const [mode, setMode] = useState<Mode>("computer");
  const [easy, setEasy] = useState(1);
  const [turn, setTurn] = useState<Turn>(() => ({ start: newBackgammon(0), now: newBackgammon(0), dice: [], left: [], done: [] }));
  const [planned, setPlanned] = useState<Step[]>([]);
  const [from, setFrom] = useState<number | null>(null);
  const [steps, setSteps] = useState(0);
  const { cell } = useGridNav(13, 26, 25);

  const { start, now, dice, left, done } = turn;
  const side = now.turn;
  const winner = winnerOf(now);
  const over = winner !== null;
  const computer = mode === "computer" && side === 1 && !over;
  const rolled = dice.length > 0;
  const options = rolled && left.length > 0 && !over ? nextSteps(now, left) : [];
  const stuck = rolled && !over && options.length === 0;
  const targets = options.filter((step) => step.from === from);
  const names = mode === "computer" ? ["You", "Computer"] : ["White", "Black"];

  const change = (next: Turn) => {
    setTurn(next);
    setFrom(null);
    setSteps(steps + 1);
  };
  const restart = (next = mode) => {
    setMode(next);
    setPlanned([]);
    const fresh = newBackgammon(0);
    change({ start: fresh, now: fresh, dice: [], left: [], done: [] });
  };
  const roll = () => {
    if (rolled || over) return;
    const next = rollDice();
    if (computer) setPlanned(choosePlay(now, next, easy === 1));
    change({ ...turn, dice: next, left: next });
  };
  const step = (move: Step) => change({ ...turn, now: takeStep(now, move), left: remove(left, move.die), done: [...done, move] });
  const endTurn = () => {
    const next = { ...now, turn: (1 - side) as Side };
    change({ start: next, now: next, dice: [], left: [], done: [] });
  };

  useDelayed(computer && !rolled ? `roll${steps}` : null, 700, roll);
  useDelayed(computer && rolled && planned.length > 0 ? `step${steps}` : null, 750, () => {
    step(planned[0]);
    setPlanned(planned.slice(1));
  });
  useDelayed(computer && rolled && planned.length === 0 ? `end${steps}` : null, 800, endTurn);
  // Nothing to choose: the turn passes after a moment to see the dice.
  useDelayed(!computer && stuck && done.length === 0 ? `stuck${steps}` : null, 1500, endTurn);

  const press = (point: number) => {
    if (computer || !rolled || over) return;
    const move = targets.find((option) => option.from - option.die === point || (point < 0 && option.from - option.die < 0));
    if (move) step(move);
    else setFrom(options.some((option) => option.from === point) && point !== from ? point : null);
  };
  useGameKeys((event) => {
    if (event.key.toLowerCase() !== "r") return false;
    if (!computer) roll();
    return true;
  });

  const status = () => {
    if (over) return mode === "computer" ? (winner === 0 ? "All home. You win!" : "The computer wins") : `${names[winner!]} wins!`;
    if (computer) return rolled ? "The computer is moving…" : "The computer rolls…";
    const who = mode === "computer" ? "" : `${names[side]}: `;
    if (!rolled) return `${who}roll the dice`;
    if (stuck) return done.length === 0 ? `${who}no move with that roll` : `${who}press Done to finish`;
    return `${who}${now.bar[side] > 0 ? "bring your checker in from the bar" : from === null ? "choose a checker" : "choose where it goes"}`;
  };

  // Points are shown as white counts them; black's are the same points from the other end.
  const pointFor = (shown: number) => (side === 0 ? shown : across(shown));
  const canStart = new Set(computer ? [] : options.map((option) => option.from));
  const canEnd = new Set(targets.map((option) => Math.max(option.from - option.die, -1)));

  const stack = (count: number, owner: number, down: boolean) => (
    <span className={cn("absolute inset-x-0 flex items-center", down ? "top-0 flex-col" : "bottom-0 flex-col-reverse")}>
      {Array.from({ length: Math.min(count, MOST_SHOWN) }, (_, i) => (
        <span key={i} className={cn("grid aspect-square w-[92%] max-w-11 place-items-center rounded-full border-2 text-xs font-bold shadow-[inset_0_0_0_2px_rgb(128_128_128/0.25)]", i > 0 && "-mt-[8%]", PAINT[owner], owner === 0 ? "text-[#2a1c14]" : "text-[#fffaf0]")}>
          {i === MOST_SHOWN - 1 && count > MOST_SHOWN ? count : ""}
        </span>
      ))}
    </span>
  );
  const pointCell = (shown: number, index: number, down: boolean) => {
    const mine = pointFor(shown);
    const [white, black] = [now.points[0][shown], now.points[1][across(shown)]];
    const owner = white > 0 ? 0 : 1;
    return (
      <button
        key={shown}
        type="button"
        {...cell(index)}
        aria-label={`Point ${shown + 1}, ${white + black === 0 ? "empty" : `${white + black} ${owner === 0 ? "white" : "black"}`}${canEnd.has(mine) ? ", can move here" : canStart.has(mine) ? ", can move" : ""}`}
        aria-pressed={from === mine}
        onClick={() => press(mine)}
        className={cn("relative h-full touch-manipulation focus-visible:z-10 focus-visible:-outline-offset-2", canEnd.has(mine) && "bg-[#1d6b41]/60")}
      >
        <svg aria-hidden viewBox="0 0 10 50" preserveAspectRatio="none" className={cn("absolute inset-0 size-full", !down && "rotate-180")}>
          <path d="M0 0h10L5 44z" fill={shown % 2 ? "#8a5a34" : "#d9b98a"} />
        </svg>
        {stack(white + black, owner, down)}
        {canStart.has(mine) && <span aria-hidden className={cn("absolute left-1/2 size-2.5 -translate-x-1/2 rounded-full ring-2 ring-white", from === mine ? "bg-signal" : "bg-[#1d6b41]", down ? "bottom-1" : "top-1")} />}
      </button>
    );
  };
  const barCell = (index: number, down: boolean) => {
    const owner = down ? 1 : 0;
    const active = owner === side && canStart.has(BAR);
    return (
      <button key={`bar${index}`} type="button" {...cell(index)} aria-label={`Bar, ${now.bar[owner]} ${owner === 0 ? "white" : "black"}`} onClick={() => owner === side && press(BAR)} className={cn("relative h-full bg-[#4a2f1c]", active && "ring-3 ring-[#1d6b41] ring-inset")}>
        {stack(now.bar[owner], owner, down)}
      </button>
    );
  };
  const row = (points: number[], first: number, down: boolean) => [...points.slice(0, 6).map((shown, i) => pointCell(shown, first + i, down)), barCell(first + 6, down), ...points.slice(6).map((shown, i) => pointCell(shown, first + 7 + i, down))];
  const top = Array.from({ length: 12 }, (_, i) => 12 + i);
  const bottom = Array.from({ length: 12 }, (_, i) => 11 - i);

  return (
    <GameLayout
      status={status()}
      stats={[[`${names[0]} to go`, pipCount(now, 0)], [`${names[1]} to go`, pipCount(now, 1)], ["Off", `${now.off[0]}–${now.off[1]}`]]}
      over={over}
      onRestart={() => restart()}
      options={
        <>
          <ModeChoice value={mode} onChange={restart} />
          {mode === "computer" && <Choice label="Computer" value={easy} onChange={setEasy} options={[[1, "Easy"], [0, "Hard"]]} />}
        </>
      }
    >
      <div className="mx-auto max-w-(--wide)">
        <div data-grid className="grid h-[min(30rem,var(--board-room))] min-h-72 grid-cols-[repeat(6,1fr)_0.8fr_repeat(6,1fr)] grid-rows-[1fr_auto_1fr] overflow-hidden rounded-[var(--radius)] border-8 border-[#4a2f1c] bg-[#b98f5c]">
          {row(top, 0, true)}
          <div className="col-span-full flex min-h-14 items-center justify-center gap-2 bg-[#a67c4c] px-2">
            {rolled ? dice.map((die, i) => <Die key={`${steps === 0}-${i}`} value={die} className={cn("w-10", dice.slice(0, i + 1).filter((other) => other === die).length > left.filter((other) => other === die).length && "opacity-35")} />) : null}
            {!computer && !rolled && !over && (
              <button type="button" className="rounded-full bg-[#2a1c14] px-5 py-2 font-semibold text-[#fffaf0]" onClick={roll}>
                Roll
              </button>
            )}
            {!computer && done.length > 0 && !over && (
              <>
                <button type="button" className="rounded-full border border-[#2a1c14] px-4 py-1.5 text-sm font-semibold text-[#2a1c14]" onClick={() => change({ ...turn, now: start, left: dice, done: [] })}>
                  Undo
                </button>
                {options.length === 0 && (
                  <button type="button" className="rounded-full bg-[#2a1c14] px-5 py-2 font-semibold text-[#fffaf0]" onClick={endTurn}>
                    Done
                  </button>
                )}
              </>
            )}
            {canEnd.has(-1) && (
              <button type="button" className="rounded-full bg-[#1d6b41] px-4 py-2 font-semibold text-white" onClick={() => press(-1)}>
                Bear off
              </button>
            )}
          </div>
          {row(bottom, 13, false)}
        </div>
        <p className="mt-2 text-center text-sm text-muted-foreground">White moves towards the bottom right, black towards the top right.</p>
      </div>
    </GameLayout>
  );
}
