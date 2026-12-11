"use client";

/** The page around a game. Each game's code is its own file, fetched only when that game is opened. */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { ArrowLeft, CircleHelp, Maximize, X } from "lucide-react";
import type { ToolComponentProps } from "@/tools/types";
import "./games.css";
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
  "highway-racer": arcade(() => import("./play/highway-racer")),
  "maze-3d": arcade(() => import("./play/maze-3d")),
  "castle-smash": arcade(() => import("./play/castle-smash")),
  "star-defender": arcade(() => import("./play/star-defender")),
  "space-rocks": arcade(() => import("./play/space-rocks")),
  "air-hockey": arcade(() => import("./play/air-hockey")),
  pool: arcade(() => import("./play/pool")),
  "mini-golf": arcade(() => import("./play/mini-golf")),
  "tower-defence": arcade(() => import("./play/tower-defence")),
  dungeon: arcade(() => import("./play/dungeon")),
  "artillery-duel": arcade(() => import("./play/artillery-duel")),
  "fruit-drop": arcade(() => import("./play/fruit-drop")),
  "magic-cube": game(() => import("./play/magic-cube")),
  "stack-tower": game(() => import("./play/stack-tower")),
  "gem-swap": game(() => import("./play/gem-swap")),
  "mahjong-solitaire": game(() => import("./play/mahjong-solitaire")),
  ludo: game(() => import("./play/ludo")),
  "snakes-and-ladders": game(() => import("./play/snakes-and-ladders")),
  backgammon: game(() => import("./play/backgammon")),
  dominoes: game(() => import("./play/dominoes")),
  "yacht-dice": game(() => import("./play/yacht-dice")),
  "spider-solitaire": game(() => import("./play/spider-solitaire")),
  freecell: game(() => import("./play/freecell")),
  hearts: game(() => import("./play/hearts")),
};

const TOUCH = "(pointer: coarse) and (max-width: 64rem)";
const watchTouch = (changed: () => void) => {
  const query = window.matchMedia(TOUCH);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};

/** Asks the browser for its own full screen. iPhones do not offer it; the game then simply fills the page. */
async function enterNative(stage: HTMLElement | null, wide?: boolean) {
  try {
    await stage?.requestFullscreen?.({ navigationUI: "hide" });
    // Only Android allows turning the screen, and only in full screen.
    const orientation = screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> };
    if (wide && window.matchMedia(TOUCH).matches) await orientation.lock?.("landscape");
  } catch {
    // Refused or not supported: the game still fills the page.
  }
}

export function GamePlayer({ metadata }: ToolComponentProps) {
  const info = getGame(metadata.slug);
  const Player = PLAYERS[metadata.slug];
  const stage = useRef<HTMLDivElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  // On a phone or tablet a game opens filling the screen; elsewhere it waits for the button.
  const touch = useSyncExternalStore(watchTouch, () => window.matchMedia(TOUCH).matches, () => false);
  const [choice, setChoice] = useState<boolean | null>(null);
  const full = choice ?? touch;

  useEffect(() => {
    if (!full) return;
    const page = document.documentElement;
    page.style.overflow = "hidden";
    return () => {
      page.style.overflow = "";
    };
  }, [full]);

  // Escape, or the phone's back gesture, ends the browser's full screen. On a computer that also closes ours.
  useEffect(() => {
    const changed = () => {
      if (!document.fullscreenElement && !window.matchMedia(TOUCH).matches) setChoice(false);
    };
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);

  if (!info || !Player) return null;

  const open = () => {
    setChoice(true);
    void enterNative(stage.current, info.wide);
  };
  const leaveNative = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
  };
  const barButton = "grid size-11 shrink-0 place-items-center rounded-md hover:bg-muted active:bg-muted";

  return (
    <div ref={stage} className="game-stage" data-full={full || undefined}>
      <div className="game-bar">
        <Link href="/categories/games" onClick={leaveNative} className="flex h-11 items-center gap-1.5 rounded-md pr-3 pl-2 text-sm font-semibold hover:bg-muted active:bg-muted">
          <ArrowLeft aria-hidden className="size-5" /> Games
        </Link>
        <p className="min-w-0 flex-1 truncate text-center font-heading font-semibold">{metadata.name}</p>
        <button type="button" aria-label="How to play" className={barButton} onClick={() => help.current?.showModal()}>
          <CircleHelp aria-hidden className="size-5" />
        </button>
        {touch && (
          <button type="button" aria-label="Hide the browser bars" className={barButton} onClick={() => (document.fullscreenElement ? leaveNative() : void enterNative(stage.current, info.wide))}>
            <Maximize aria-hidden className="size-5" />
          </button>
        )}
        <button
          type="button"
          aria-label="Leave full screen"
          className={barButton}
          onClick={() => {
            leaveNative();
            setChoice(false);
          }}
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>

      <header className="game-header -mt-4 mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b border-border pb-5 sm:-mt-8 sm:mb-8">
        <div>
          <h1 className="font-heading text-[length:var(--t-l)] leading-tight font-semibold tracking-[-0.03em]">{metadata.name}</h1>
          <p className="mt-1 text-muted-foreground max-sm:hidden">{metadata.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="meta">
            {GENRES[info.genre]} · {playersLabel(info)} ·{" "}
            <a href="#how-to-play" className="text-foreground underline decoration-signal underline-offset-4">
              How to play
            </a>
          </p>
          <button type="button" className="chip" onClick={open}>
            <Maximize aria-hidden className="size-4" /> Full screen
          </button>
        </div>
      </header>

      <Player slug={metadata.slug} />
      {info.wide && <p className="game-turn">Turn your phone on its side for a bigger board.</p>}

      <dialog ref={help} className="game-help" aria-labelledby="game-help-title">
        <h2 id="game-help-title" className="font-heading text-xl font-semibold tracking-tight">
          How to play {metadata.name}
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          {info.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <p className="mt-3 text-muted-foreground">{info.controls}</p>
        <form method="dialog" className="mt-5">
          <button type="submit" className="btn-flood" data-variant="solid">
            Got it
          </button>
        </form>
      </dialog>
    </div>
  );
}
