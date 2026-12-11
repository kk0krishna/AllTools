"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, useBest, useGameKeys, useTicker, type GameProps } from "../kit";
import { pick, randomInt } from "../logic/random";

const SECONDS = 60;
const SKIP_COST = 3;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "Skip"];

/** Sums grow with the score: larger numbers, then times and divide. */
function newSum(score: number): { text: string; answer: string } {
  const reach = 10 + score * 2;
  const signs = score < 5 ? ["+", "−"] : ["+", "−", "×", "÷"];
  const sign = pick(signs);
  const a = 2 + randomInt(reach);
  const b = 2 + randomInt(reach);
  const small = 2 + randomInt(Math.min(4 + Math.floor(score / 3), 11));
  const factor = 2 + randomInt(11);
  if (sign === "+") return { text: `${a} + ${b}`, answer: String(a + b) };
  if (sign === "−") return { text: `${a + b} − ${a}`, answer: String(b) };
  if (sign === "×") return { text: `${small} × ${factor}`, answer: String(small * factor) };
  return { text: `${small * factor} ÷ ${small}`, answer: String(factor) };
}

export default function MathSprint({ slug }: GameProps) {
  const [left, setLeft] = useState(SECONDS);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [sum, setSum] = useState(() => newSum(0));
  const [draft, setDraft] = useState("");
  const [best, report] = useBest(slug);
  const over = left === 0;

  const spend = (seconds: number) => {
    const next = Math.max(left - seconds, 0);
    setLeft(next);
    if (next > 0) return;
    setRunning(false);
    report(score);
  };
  useTicker(running, 1000, () => spend(1));

  const restart = () => {
    setLeft(SECONDS);
    setScore(0);
    setSum(newSum(0));
    setDraft("");
    setRunning(true);
  };
  const press = (key: string) => {
    if (!running) return;
    if (key === "⌫") return setDraft(draft.slice(0, -1));
    if (key === "Skip") {
      setSum(newSum(score));
      setDraft("");
      return spend(SKIP_COST);
    }
    const next = (draft + key).slice(0, 4);
    if (next !== sum.answer) return setDraft(next);
    setScore(score + 1);
    setSum(newSum(score + 1));
    setDraft("");
  };

  useGameKeys((event) => {
    const key = { Backspace: "⌫", s: "Skip", S: "Skip" }[event.key] ?? event.key;
    if (!KEYS.includes(key)) return false;
    press(key);
    return true;
  });

  return (
    <GameLayout
      status={over ? `Time! You solved ${score}` : running ? "Go!" : "Sixty seconds. Ready?"}
      stats={[["Seconds", left], ["Solved", score], ["Best", best ?? 0]]}
      over={over}
      onRestart={restart}
      restartLabel={running ? "Restart" : "Start"}
    >
      <div className="mx-auto max-w-sm">
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full origin-left transition-transform duration-1000 ease-linear", left <= 10 ? "bg-signal" : "bg-foreground")} style={{ transform: `scaleX(${left / SECONDS})` }} />
        </div>
        <div className={cn("mt-4 rounded-[var(--radius)] border border-border bg-card py-8 text-center", !running && "opacity-40")}>
          <p className="font-heading text-5xl font-semibold tabular-nums">{running ? sum.text : "7 + 5"}</p>
          <p aria-label={`Your answer ${draft || "empty"}`} className={cn("mx-auto mt-4 h-12 w-28 border-b-2 text-4xl font-semibold tabular-nums", draft.length >= sum.answer.length ? "border-signal text-signal" : "border-foreground")}>
            {draft}
          </p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {KEYS.map((key) => (
            <button key={key} type="button" aria-label={key === "⌫" ? "Delete" : key} disabled={!running} className="icon-button h-14! w-full! touch-manipulation bg-card text-xl font-semibold disabled:opacity-40" onClick={() => press(key)}>
              {key}
            </button>
          ))}
        </div>
      </div>
    </GameLayout>
  );
}
