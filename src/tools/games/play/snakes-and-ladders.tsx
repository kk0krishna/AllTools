"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, ModeChoice, useDelayed, useGameKeys, type GameProps, type Mode } from "../kit";
import { JUMPS, walk } from "../logic/ludo";
import { randomInt } from "../logic/random";
import { Die } from "./die";

const PAINT = ["#d21f2b", "#3566c2"];

/** Middle of a square on a 10 by 10 board that climbs from the bottom left, turning at each end. */
function middleOf(square: number): [number, number] {
  if (square === 0) return [-0.35, 9.5];
  const row = Math.floor((square - 1) / 10);
  const along = (square - 1) % 10;
  return [(row % 2 === 0 ? along : 9 - along) + 0.5, 9.5 - row];
}

function Ladder({ from, to }: { from: number; to: number }) {
  const [[x1, y1], [x2, y2]] = [middleOf(from), middleOf(to)];
  const long = Math.hypot(x2 - x1, y2 - y1);
  const [nx, ny] = [(-(y2 - y1) / long) * 0.17, ((x2 - x1) / long) * 0.17];
  const rungs = Math.round(long / 0.42);
  return (
    <g stroke="#a9763a" strokeWidth="0.1" strokeLinecap="round">
      <path d={`M${x1 + nx} ${y1 + ny}L${x2 + nx} ${y2 + ny}M${x1 - nx} ${y1 - ny}L${x2 - nx} ${y2 - ny}`} />
      {Array.from({ length: rungs - 1 }, (_, i) => {
        const part = (i + 1) / rungs;
        const [x, y] = [x1 + (x2 - x1) * part, y1 + (y2 - y1) * part];
        return <path key={i} strokeWidth="0.07" d={`M${x + nx} ${y + ny}L${x - nx} ${y - ny}`} />;
      })}
    </g>
  );
}

function Snake({ from, to, index }: { from: number; to: number; index: number }) {
  const [[x1, y1], [x2, y2]] = [middleOf(from), middleOf(to)];
  const [dx, dy] = [x2 - x1, y2 - y1];
  const long = Math.hypot(dx, dy);
  const bend = Math.min(long * 0.2, 0.75);
  const [nx, ny] = [(-dy / long) * bend, (dx / long) * bend];
  const body = `M${x1} ${y1}C${x1 + dx * 0.25 + nx} ${y1 + dy * 0.25 + ny} ${x1 + dx * 0.35 + nx} ${y1 + dy * 0.35 + ny} ${x1 + dx * 0.5} ${y1 + dy * 0.5}S${x1 + dx * 0.75 - nx} ${y1 + dy * 0.75 - ny} ${x2} ${y2}`;
  const paint = ["#2f8f5a", "#7a5bb5", "#c2571f"][index % 3];
  return (
    <g fill="none" strokeLinecap="round">
      <path d={body} stroke="rgb(0 0 0 / 0.35)" strokeWidth="0.3" />
      <path d={body} stroke={paint} strokeWidth="0.24" />
      <path d={body} stroke="#ffffff" strokeOpacity="0.5" strokeWidth="0.07" strokeDasharray="0.02 0.24" />
      <circle cx={x1} cy={y1} r="0.22" fill={paint} stroke="rgb(0 0 0 / 0.35)" strokeWidth="0.03" />
      <circle cx={x1 - 0.08} cy={y1 - 0.05} r="0.05" fill="#ffffff" />
      <circle cx={x1 + 0.08} cy={y1 - 0.05} r="0.05" fill="#ffffff" />
    </g>
  );
}

export default function SnakesAndLadders({}: GameProps) {
  const [mode, setMode] = useState<Mode>("computer");
  const [places, setPlaces] = useState([0, 0]);
  const [turn, setTurn] = useState(0);
  const [roll, setRoll] = useState<number | null>(null);
  const [steps, setSteps] = useState(0);
  const [landed, setLanded] = useState<number | null>(null);
  const [note, setNote] = useState("");

  const winner = places.indexOf(100);
  const over = winner !== -1;
  const names = mode === "computer" ? ["You", "Computer"] : ["Player 1", "Player 2"];
  const computer = mode === "computer" && turn === 1;

  const restart = (next = mode) => {
    setMode(next);
    setPlaces([0, 0]);
    setTurn(0);
    setRoll(null);
    setLanded(null);
    setNote("");
    setSteps(steps + 1);
  };
  const throwDie = () => {
    if (over || roll !== null) return;
    const die = 1 + randomInt(6);
    const next = walk(places[turn], die);
    setRoll(die);
    setPlaces(places.with(turn, next.landed));
    setLanded(next.to);
    setNote("");
    setSteps(steps + 1);
  };
  useDelayed(computer && roll === null && !over ? `roll${steps}` : null, 800, throwDie);
  // First the counter walks, then a snake or ladder takes it on.
  useDelayed(roll !== null && landed !== null ? `jump${steps}` : null, 800, () => {
    const from = places[turn];
    const to = landed!;
    setPlaces(places.with(turn, to));
    setNote(to > from ? `Up a ladder to ${to}!` : to < from ? `Down a snake to ${to}` : "");
    setLanded(null);
    setRoll(null);
    setSteps(steps + 1);
    if (to !== 100 && roll !== 6) setTurn(1 - turn);
  });
  useGameKeys((event) => {
    if (event.key !== " " && event.key !== "Enter") return false;
    if (!computer) throwDie();
    return true;
  });

  const status = over ? (mode === "computer" ? (winner === 0 ? "You reach 100. You win!" : "The computer wins") : `${names[winner]} wins!`) : `${note ? `${note}. ` : ""}${computer ? "The computer rolls…" : mode === "computer" ? "Your roll" : `${names[turn]}, roll`}`;
  return (
    <GameLayout
      status={status}
      stats={names.map((name, who) => [name, places[who]] as const)}
      over={over}
      onRestart={() => restart()}
      options={
        <>
          <button type="button" aria-label={roll === null ? "Roll the die" : `Rolled ${roll}`} disabled={computer || roll !== null || over} onClick={throwDie} className="flex items-center gap-3 rounded-[var(--radius)] border-2 p-2 pr-4 font-semibold disabled:opacity-70" style={{ borderColor: PAINT[turn] }}>
            <Die key={steps} value={roll ?? 6} className={cn("w-14", roll !== null && "animate-in duration-300 spin-in-180 zoom-in-50")} />
            {computer || over ? names[turn] : "Roll"}
          </button>
          <ModeChoice value={mode} onChange={restart} />
        </>
      }
    >
      <div className="mx-auto max-w-(--board)">
        <svg viewBox="-0.75 -0.05 10.8 10.1" role="img" aria-label={`Board. ${names.map((name, who) => `${name} on ${places[who]}`).join(", ")}`} className="block w-full rounded-[var(--radius)] border border-border bg-card">
          {Array.from({ length: 100 }, (_, i) => {
            const [x, y] = middleOf(i + 1);
            return (
              <g key={i}>
                <rect x={x - 0.5} y={y - 0.5} width="1" height="1" className={(Math.floor(i / 10) + i) % 2 ? "fill-muted" : "fill-background"} stroke="var(--border)" strokeWidth="0.02" />
                <text x={x - 0.42} y={y - 0.22} fontSize="0.24" fontWeight="600" className="fill-muted-foreground">
                  {i + 1}
                </text>
              </g>
            );
          })}
          {Object.entries(JUMPS).map(([from, to], index) => (to > Number(from) ? <Ladder key={from} from={Number(from)} to={to} /> : <Snake key={from} from={Number(from)} to={to} index={index} />))}
          {places.map((place, who) => {
            const [x, y] = middleOf(place);
            const shared = places[0] === places[1];
            return (
              <g key={who} className="transition-transform duration-500" style={{ transform: `translate(${x + (shared ? (who - 0.5) * 0.34 : 0)}px, ${y + 0.12}px)` }}>
                <circle r="0.27" fill={PAINT[who]} stroke="#ffffff" strokeWidth="0.06" />
                <text y="0.1" textAnchor="middle" fontSize="0.28" fontWeight="700" fill="#ffffff">
                  {who + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </GameLayout>
  );
}
