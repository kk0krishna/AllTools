/** Scoring for the guessing games. */

/** Pegs in the right place, and pegs of a right colour in a wrong place. */
export function scoreCode(code: readonly number[], guess: readonly number[]): { exact: number; near: number } {
  const exact = code.filter((peg, at) => guess[at] === peg).length;
  const shared = [...new Set(code)].reduce(
    (sum, colour) => sum + Math.min(code.filter((peg) => peg === colour).length, guess.filter((peg) => peg === colour).length),
    0,
  );
  return { exact, near: shared - exact };
}

export type LetterMark = "right" | "elsewhere" | "absent";

/** Marks exact letters first, so a repeated letter is never counted more often than the word holds it. */
export function markWord(word: string, guess: string): LetterMark[] {
  const spare = [...word].filter((letter, at) => guess[at] !== letter);
  return [...guess].map((letter, at) => {
    if (word[at] === letter) return "right";
    const found = spare.indexOf(letter);
    if (found === -1) return "absent";
    spare.splice(found, 1);
    return "elsewhere";
  });
}
