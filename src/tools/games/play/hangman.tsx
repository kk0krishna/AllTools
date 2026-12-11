"use client";

import { useState, type FormEvent } from "react";
import { GameLayout, ModeChoice, useGameKeys, type GameProps, type Mode } from "../kit";
import { pick } from "../logic/random";
import { THEMES, type Theme } from "../logic/words";
import { LetterKeys } from "./keyboard";

const LIVES = 6;
const PARTS = ["M70 34a10 10 0 1 0 .01 0", "M70 54v30", "M70 62l-14 12", "M70 62l14 12", "M70 84l-12 18", "M70 84l12 18"];

const newWord = () => {
  const theme = pick(Object.keys(THEMES) as Theme[]);
  return { word: pick(THEMES[theme]), hint: `Theme: ${theme}` };
};

export default function Hangman({}: GameProps) {
  const [mode, setMode] = useState<Mode>("computer");
  const [secret, setSecret] = useState<{ word: string; hint: string } | null>(newWord);
  const [guessed, setGuessed] = useState("");
  const [draft, setDraft] = useState("");
  const [streak, setStreak] = useState(0);

  const word = secret?.word ?? "";
  const wrong = [...guessed].filter((letter) => !word.includes(letter)).length;
  const lost = wrong >= LIVES;
  const won = word !== "" && [...word].every((letter) => letter === " " || guessed.includes(letter));
  const over = lost || won;

  const restart = (next = mode) => {
    setMode(next);
    setSecret(next === "computer" ? newWord() : null);
    setGuessed("");
    setDraft("");
  };

  const guess = (letter: string) => {
    if (over || !word || guessed.includes(letter)) return;
    const all = guessed + letter;
    setGuessed(all);
    if ([...word].every((sign) => sign === " " || all.includes(sign))) setStreak(streak + 1);
    else if ([...all].filter((sign) => !word.includes(sign)).length >= LIVES) setStreak(0);
  };
  useGameKeys((event) => {
    if (!/^[a-z]$/i.test(event.key)) return false;
    guess(event.key.toLowerCase());
    return true;
  });

  const clean = draft.toLowerCase().replace(/[^a-z ]/g, "").replace(/ +/g, " ").trim();
  const setWord = (event: FormEvent) => {
    event.preventDefault();
    if (clean.replaceAll(" ", "").length >= 2) setSecret({ word: clean, hint: "Set by your friend" });
  };

  return (
    <GameLayout
      status={!secret ? "Player 1: type a secret word" : won ? (mode === "friend" ? "Player 2 guessed it!" : "You guessed it. You win!") : lost ? `Out of guesses. The word was “${word}”` : "Guess a letter"}
      stats={[["Wrong", `${wrong} of ${LIVES}`], ...(mode === "computer" ? [["In a row", streak] as const] : [])]}
      over={over}
      onRestart={() => restart()}
      restartLabel="New word"
      options={<ModeChoice value={mode} onChange={restart} />}
    >
      {secret ? (
        <>
          <div className="mx-auto grid max-w-xl items-center gap-4 sm:grid-cols-[10rem_1fr]">
            <svg viewBox="0 0 120 120" role="img" aria-label={`${wrong} of ${LIVES} parts drawn`} className="mx-auto w-32 fill-none stroke-foreground sm:w-full" strokeWidth="3.5" strokeLinecap="round">
              <path d="M10 114h60M26 114V10h44v14" className="stroke-muted-foreground" />
              {PARTS.slice(0, wrong).map((part) => (
                <path key={part} d={part} className={lost ? "stroke-signal" : undefined} />
              ))}
            </svg>
            <div>
              <p className="meta mb-3 text-center sm:text-left">{secret.hint}</p>
              <p aria-label={[...word].map((letter) => (letter === " " ? "space" : guessed.includes(letter) ? letter : "blank")).join(", ")} role="img" className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                {[...word].map((letter, index) =>
                  letter === " " ? (
                    <span key={index} className="w-4" />
                  ) : (
                    <span key={index} className={`grid h-11 w-8 place-items-center border-b-2 border-foreground font-heading text-2xl font-semibold uppercase ${lost && !guessed.includes(letter) ? "text-signal" : ""}`}>
                      {over || guessed.includes(letter) ? letter : ""}
                    </span>
                  ),
                )}
              </p>
            </div>
          </div>
          <LetterKeys
            onLetter={guess}
            isUsed={(letter) => guessed.includes(letter)}
            look={(letter) => (!guessed.includes(letter) ? "" : word.includes(letter) ? "bg-foreground! text-background" : "opacity-30 line-through")}
          />
        </>
      ) : (
        <form onSubmit={setWord} className="mx-auto max-w-md space-y-4 rounded-[var(--radius)] border border-border bg-card p-5">
          <label htmlFor="hangman-word" className="block font-semibold">
            Secret word or short phrase
          </label>
          <input
            id="hangman-word"
            type="password"
            autoComplete="off"
            maxLength={24}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="h-12 w-full rounded-[var(--radius)] border border-input bg-background px-3 text-base"
          />
          <p className="text-sm text-muted-foreground">Letters only, at least two. It stays hidden as you type. Then hand the device to player 2.</p>
          <button type="submit" className="btn-flood disabled:opacity-40" data-variant="solid" disabled={clean.replaceAll(" ", "").length < 2}>
            Start guessing
          </button>
        </form>
      )}
    </GameLayout>
  );
}
