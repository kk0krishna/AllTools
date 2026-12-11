"use client";

import { cn } from "@/lib/utils";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

interface LetterKeysProps {
  onLetter: (letter: string) => void;
  /** Extra classes for a key, for example to show a used letter. */
  look?: (letter: string) => string;
  isUsed?: (letter: string) => boolean;
  onEnter?: () => void;
  onBack?: () => void;
}

const KEY = "grid h-12 min-w-0 flex-1 touch-manipulation place-items-center rounded-md border border-border bg-card text-sm font-semibold uppercase transition-colors hover:border-foreground sm:h-13 sm:text-base";

export function LetterKeys({ onLetter, look, isUsed, onEnter, onBack }: LetterKeysProps) {
  return (
    <div className="mx-auto mt-5 max-w-xl space-y-1.5">
      {ROWS.map((row, index) => (
        <div key={row} className={cn("flex gap-1 sm:gap-1.5", index === 1 && "px-[4%]", index === 2 && !onEnter && "px-[14%]")}>
          {index === 2 && onEnter && (
            <button type="button" className={cn(KEY, "flex-[1.7] text-xs! normal-case")} onClick={onEnter}>
              Enter
            </button>
          )}
          {[...row].map((letter) => (
            <button key={letter} type="button" aria-disabled={isUsed?.(letter)} className={cn(KEY, look?.(letter))} onClick={() => onLetter(letter)}>
              {letter}
            </button>
          ))}
          {index === 2 && onBack && (
            <button type="button" aria-label="Delete letter" className={cn(KEY, "flex-[1.7]")} onClick={onBack}>
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
