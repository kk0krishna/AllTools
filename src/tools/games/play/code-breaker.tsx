"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, ModeChoice, useBest, useGameKeys, type GameProps, type Mode } from "../kit";
import { scoreCode } from "../logic/guesses";
import { randomInt } from "../logic/random";

const PEGS = 4;
const TRIES = 10;
// Each colour also has a number, so the game works without seeing colour.
const COLOURS = [
  ["Red", "bg-[#d21f2b] text-white"],
  ["Amber", "bg-[#e3a33b] text-black"],
  ["Green", "bg-[#2f7d6d] text-white"],
  ["Blue", "bg-[#5a63b8] text-white"],
  ["White", "bg-white text-black"],
  ["Black", "bg-[#1c2321] text-white"],
] as const;

const randomCode = () => Array.from({ length: PEGS }, () => randomInt(COLOURS.length));

function Peg({ colour }: { colour: number | undefined }) {
  return (
    <span className={cn("grid size-9 place-items-center rounded-full border text-sm font-bold sm:size-10", colour === undefined ? "border-dashed border-muted-foreground/50" : `border-black/30 ${COLOURS[colour][1]}`)}>
      {colour === undefined ? "" : colour + 1}
    </span>
  );
}

export default function CodeBreaker({ slug }: GameProps) {
  const [mode, setMode] = useState<Mode>("computer");
  const [code, setCode] = useState<number[] | null>(randomCode);
  const [guesses, setGuesses] = useState<number[][]>([]);
  const [draft, setDraft] = useState<number[]>([]);
  const [best, report] = useBest(slug, "lower");

  const won = code !== null && guesses.at(-1)?.join() === code.join();
  const over = won || guesses.length === TRIES;

  const restart = (next = mode) => {
    setMode(next);
    setCode(next === "computer" ? randomCode() : null);
    setGuesses([]);
    setDraft([]);
  };
  const add = (colour: number) => {
    if (!over && draft.length < PEGS) setDraft([...draft, colour]);
  };
  const submit = () => {
    if (over || draft.length < PEGS) return;
    setDraft([]);
    if (!code) return setCode(draft);
    setGuesses([...guesses, draft]);
    if (draft.join() === code.join() && mode === "computer") report(guesses.length + 1);
  };

  useGameKeys((event) => {
    const colour = Number(event.key) - 1;
    if (colour in COLOURS) add(colour);
    else if (event.key === "Backspace") setDraft(draft.slice(0, -1));
    else if (event.key === "Enter") submit();
    else return false;
    return true;
  });

  const status = !code ? "Player 1: set a secret code" : won ? `Cracked in ${guesses.length}. ${mode === "friend" ? "Player 2 wins!" : "You win!"}` : over ? "Out of guesses. Here is the code" : mode === "friend" ? "Player 2: crack the code" : "Crack the code";
  return (
    <GameLayout
      status={status}
      stats={[["Guess", `${over ? guesses.length : guesses.length + 1} of ${TRIES}`], ...(mode === "computer" ? [["Fewest", best ?? "–"] as const] : [])]}
      over={over}
      onRestart={() => restart()}
      restartLabel="New code"
      options={<ModeChoice value={mode} onChange={restart} />}
    >
      <div className="mx-auto max-w-sm rounded-[var(--radius)] border border-border bg-card p-3 sm:p-5">
        {over && code && (
          <div aria-label={`The code was ${code.map((peg) => COLOURS[peg][0]).join(", ")}`} role="img" className="mb-3 flex gap-2 rounded-md bg-muted p-2">
            {code.map((peg, index) => (
              <Peg key={index} colour={peg} />
            ))}
          </div>
        )}
        <ol className="space-y-1.5">
          {code &&
            guesses.map((guess, index) => {
              const { exact, near } = scoreCode(code, guess);
              return (
                <li key={index} className="flex items-center gap-2" aria-label={`Guess ${index + 1}: ${guess.map((peg) => COLOURS[peg][0]).join(", ")}. ${exact} in the right place, ${near} in the wrong place`}>
                  <span className="meta w-5">{index + 1}</span>
                  {guess.map((peg, at) => (
                    <Peg key={at} colour={peg} />
                  ))}
                  <span aria-hidden className="ml-auto grid grid-cols-2 gap-1">
                    {Array.from({ length: PEGS }, (_, at) => (
                      <span key={at} className={cn("size-3 rounded-full", at < exact ? "bg-signal" : at < exact + near ? "border-2 border-signal" : "bg-border")} />
                    ))}
                  </span>
                </li>
              );
            })}
        </ol>
        {!over && (
          <div className={cn(guesses.length > 0 && "mt-3 border-t border-border pt-3")}>
            <div className="flex items-center gap-2">
              <span className="meta w-5">{code ? guesses.length + 1 : ""}</span>
              {Array.from({ length: PEGS }, (_, at) => (
                <button key={at} type="button" aria-label={draft[at] === undefined ? `Peg ${at + 1}, empty` : `Clear peg ${at + 1}, ${COLOURS[draft[at]][0]}`} className="rounded-full" onClick={() => setDraft(draft.filter((_, index) => index !== at))}>
                  <Peg colour={draft[at]} />
                </button>
              ))}
              <button type="button" className="chip ml-auto disabled:opacity-40" aria-pressed={draft.length === PEGS} disabled={draft.length < PEGS} onClick={submit}>
                {code ? "Check" : "Set code"}
              </button>
            </div>
            <div role="group" aria-label="Colours" className="mt-4 grid grid-cols-6 gap-1.5">
              {COLOURS.map(([name], colour) => (
                <button key={name} type="button" aria-label={name} className="grid touch-manipulation place-items-center rounded-md border border-border py-2 hover:border-foreground" onClick={() => add(colour)}>
                  <Peg colour={colour} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </GameLayout>
  );
}
