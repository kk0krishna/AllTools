"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, useBest, useGameKeys, type GameProps } from "../kit";
import { markWord, type LetterMark } from "../logic/guesses";
import { pick } from "../logic/random";
import { ANSWERS } from "../logic/words";
import { FIVE_LETTER_WORDS } from "../logic/words5";
import { LetterKeys } from "./keyboard";

const LENGTH = 5;
const TRIES = 6;
const DICTIONARY = new Set(FIVE_LETTER_WORDS.match(/.{5}/g));
const LOOKS: Record<LetterMark, string> = {
  right: "border-foreground bg-foreground text-background",
  elsewhere: "rounded-full border-2 border-chart-4 bg-chart-4/20",
  absent: "border-border bg-muted text-muted-foreground/60",
};
const KEY_LOOKS: Record<LetterMark, string> = { right: "bg-foreground! text-background", elsewhere: "border-2! border-chart-4! bg-chart-4/20!", absent: "opacity-35" };
const WORDS: Record<LetterMark, string> = { right: "right place", elsewhere: "wrong place", absent: "not in the word" };

export default function WordGuess({ slug }: GameProps) {
  const [word, setWord] = useState(() => pick(ANSWERS));
  const [guesses, setGuesses] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [streak, setStreak] = useState(0);
  const [best, report] = useBest(slug);

  const won = guesses.at(-1) === word;
  const over = won || guesses.length === TRIES;

  // The best mark each letter has earned so far, for the keyboard.
  const known = new Map<string, LetterMark>();
  for (const guess of guesses) {
    markWord(word, guess).forEach((mark, at) => {
      const old = known.get(guess[at]);
      if (old !== "right" && (mark === "right" || old !== "elsewhere")) known.set(guess[at], mark);
    });
  }

  const type = (letter: string) => {
    if (over || draft.length >= LENGTH) return;
    setDraft(draft + letter);
    setNote("");
  };
  const enter = () => {
    if (over) return;
    if (draft.length < LENGTH) return setNote("Five letters, please");
    if (!DICTIONARY.has(draft)) return setNote(`“${draft}” is not in the word list`);
    if (guesses.includes(draft)) return setNote("You already tried that");
    setGuesses([...guesses, draft]);
    setDraft("");
    if (draft === word) {
      setStreak(streak + 1);
      report(streak + 1);
    } else if (guesses.length + 1 === TRIES) setStreak(0);
  };
  const back = () => {
    setDraft(draft.slice(0, -1));
    setNote("");
  };

  useGameKeys((event) => {
    if (event.key === "Enter") enter();
    else if (event.key === "Backspace") back();
    else if (/^[a-z]$/i.test(event.key)) type(event.key.toLowerCase());
    else return false;
    return true;
  });

  return (
    <GameLayout
      status={won ? `Got it in ${guesses.length}. You win!` : over ? `The word was “${word}”` : note || "Find the five-letter word"}
      stats={[["Try", `${over ? guesses.length : guesses.length + 1} of ${TRIES}`], ["In a row", streak], ["Best run", best ?? 0]]}
      over={over}
      onRestart={() => {
        setWord(pick(ANSWERS));
        setGuesses([]);
        setDraft("");
        setNote("");
        if (!over) setStreak(0);
      }}
      restartLabel="New word"
    >
      <div className="mx-auto grid w-fit gap-1.5">
        {Array.from({ length: TRIES }, (_, row) => {
          const guess = guesses[row];
          const text = guess ?? (row === guesses.length ? draft : "");
          const marks = guess ? markWord(word, guess) : null;
          return (
            <div key={row} className="flex gap-1.5">
              {Array.from({ length: LENGTH }, (_, at) => (
                <span
                  key={at}
                  role="img"
                  aria-label={text[at] ? `${text[at]}${marks ? `, ${WORDS[marks[at]]}` : ""}` : "empty"}
                  className={cn(
                    "grid size-13 place-items-center rounded-md border font-heading text-2xl font-bold uppercase sm:size-14",
                    marks ? LOOKS[marks[at]] : text[at] ? "border-foreground bg-card" : "border-border bg-card",
                  )}
                >
                  {text[at] ?? ""}
                </span>
              ))}
            </div>
          );
        })}
      </div>
      <LetterKeys
        onLetter={type}
        onEnter={enter}
        onBack={back}
        look={(letter) => {
          const mark = known.get(letter);
          return mark ? KEY_LOOKS[mark] : "";
        }}
      />
    </GameLayout>
  );
}
