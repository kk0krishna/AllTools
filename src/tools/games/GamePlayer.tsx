"use client";

/** The page around a game. Each game's code is its own file, fetched only when that game is opened. */
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { ToolComponentProps } from "@/tools/types";
import type { GameProps } from "./kit";
import { GENRES, getGame, playersLabel } from "./metadata";
import type { ArcadeConfig } from "./play/arcade";

const loading = () => <div aria-busy className="mx-auto aspect-square w-full max-w-md animate-pulse rounded-[var(--radius)] bg-muted" />;

/** Boards are random and scores are stored in the browser, so games are never drawn at build time. */
const game = (load: () => Promise<{ default: ComponentType<GameProps> }>) => dynamic(load, { ssr: false, loading });

const arcade = (load: () => Promise<{ config: ArcadeConfig }>) =>
  game(async () => {
    const [{ Arcade }, { config }] = await Promise.all([import("./play/arcade"), load()]);
    return { default: ({ slug }) => <Arcade slug={slug} {...config} /> };
  });

const stones = game(() => import("./play/stones"));

const PLAYERS: Record<string, ComponentType<GameProps>> = {
  "tic-tac-toe": stones,
  "four-in-a-row": stones,
  reversi: stones,
  gomoku: stones,
  hex: stones,
  "nine-mens-morris": stones,
  go: stones,
  "chinese-checkers": stones,
  chess: game(() => import("./play/chess")),
  checkers: game(() => import("./play/checkers")),
  "dots-and-boxes": game(() => import("./play/dots-and-boxes")),
  mancala: game(() => import("./play/mancala")),
  "sea-battle": game(() => import("./play/sea-battle")),
  "2048": game(() => import("./play/tiles-2048")),
  sudoku: game(() => import("./play/sudoku")),
  minesweeper: game(() => import("./play/minesweeper")),
  "sliding-puzzle": game(() => import("./play/sliding-puzzle")),
  "lights-off": game(() => import("./play/lights-off")),
  nonogram: game(() => import("./play/nonogram")),
  "box-pusher": game(() => import("./play/box-pusher")),
  snake: arcade(() => import("./play/snake")),
  "brick-breaker": arcade(() => import("./play/brick-breaker")),
  "paddle-duel": arcade(() => import("./play/paddle-duel")),
  "cave-flyer": arcade(() => import("./play/cave-flyer")),
  "sky-hopper": arcade(() => import("./play/sky-hopper")),
  "road-hopper": arcade(() => import("./play/road-hopper")),
  "bubble-shooter": arcade(() => import("./play/bubble-shooter")),
  solitaire: game(() => import("./play/solitaire")),
  blackjack: game(() => import("./play/blackjack")),
  "crazy-eights": game(() => import("./play/crazy-eights")),
  hangman: game(() => import("./play/hangman")),
  "word-guess": game(() => import("./play/word-guess")),
  "word-search": game(() => import("./play/word-search")),
  "memory-match": game(() => import("./play/memory-match")),
  "pattern-echo": game(() => import("./play/pattern-echo")),
  "math-sprint": game(() => import("./play/math-sprint")),
  "code-breaker": game(() => import("./play/code-breaker")),
  "reaction-time": game(() => import("./play/reaction-time")),
  "whack-a-mole": game(() => import("./play/whack-a-mole")),
  "tap-duel": game(() => import("./play/tap-duel")),
};

export function GamePlayer({ metadata }: ToolComponentProps) {
  const info = getGame(metadata.slug);
  const Player = PLAYERS[metadata.slug];
  if (!info || !Player) return null;

  return (
    <>
      <header className="-mt-4 mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 border-b border-border pb-5 sm:-mt-8 sm:mb-8">
        <div>
          <h1 className="font-heading text-[length:var(--t-l)] leading-tight font-semibold tracking-[-0.03em]">{metadata.name}</h1>
          <p className="mt-1 text-muted-foreground max-sm:hidden">{metadata.description}</p>
        </div>
        <p className="meta">
          {GENRES[info.genre]} · {playersLabel(info)} ·{" "}
          <a href="#how-to-play" className="text-foreground underline decoration-signal underline-offset-4">
            How to play
          </a>
        </p>
      </header>
      <Player slug={metadata.slug} />
    </>
  );
}
