"use client";

/** One board for every game on the narabe engine: it knows the rules, this shows them and takes the moves. */
import { useState, type CSSProperties } from "react";
import { canPass, discCount, passTurn, pieceMoves, scoreArea, turnChoices, type GameState, type Point, type RuleVariant, type Stone } from "@johnmorrisdotca/narabe";
import { boardSvg } from "@johnmorrisdotca/narabe/draw";
import { KOMI } from "@johnmorrisdotca/narabe/rules/go";
import { Choice, GameLayout, ModeChoice, useDelayed, useGridNav, type GameProps, type Mode } from "../kit";
import { act, actionsOf, chooseAction, newGame, type Level } from "../logic/stones";

type Skin = "wood" | "paper" | "discs" | "felt";

interface StoneGame {
  variant: RuleVariant;
  size?: number;
  /** Names of the first and second player's pieces. */
  names: readonly [string, string];
  skin: Skin;
  /** Draw X and O instead of stones. */
  marks?: boolean;
  /** Dot the places a piece may go. */
  hints?: boolean;
  friendOnly?: boolean;
  /** Narrowest the board may be drawn before it scrolls sideways. */
  minWidth?: number;
}

const GAMES: Record<string, StoneGame> = {
  "tic-tac-toe": { variant: "tictactoe", names: ["X", "O"], skin: "paper", marks: true },
  "four-in-a-row": { variant: "dropFour", names: ["Red", "Amber"], skin: "discs" },
  reversi: { variant: "reversi", names: ["Black", "White"], skin: "felt", hints: true },
  gomoku: { variant: "freestyle", size: 13, names: ["Black", "White"], skin: "wood" },
  hex: { variant: "hex", size: 11, names: ["Black", "White"], skin: "wood", minWidth: 480 },
  "nine-mens-morris": { variant: "nineMensMorris", names: ["Black", "White"], skin: "wood", hints: true },
  go: { variant: "go", size: 9, names: ["Black", "White"], skin: "wood", friendOnly: true },
  "chinese-checkers": { variant: "chineseCheckers", names: ["Black", "White"], skin: "wood", hints: true, friendOnly: true },
};

const PAPER = { "--nb-wood": "var(--card)", "--nb-cell-light": "var(--card)", "--nb-line": "var(--muted-foreground)", "--nb-accent": "var(--signal)" };
const SKINS: Record<Skin, Record<string, string>> = {
  wood: {
    "--nb-wood": "light-dark(#e2c48d, #8f7146)",
    "--nb-cell-light": "light-dark(#efdcb2, #a98a5b)",
    "--nb-good": "#1d6b41",
  },
  paper: { ...PAPER, "--nb-black": "transparent", "--nb-white": "transparent" },
  discs: { ...PAPER, "--nb-black": "var(--chart-1)", "--nb-white": "var(--chart-4)", "--nb-accent": "var(--foreground)" },
  felt: { "--nb-wood": "light-dark(#2f6b4d, #1d4532)", "--nb-cell-light": "light-dark(#4b8f6b, #2c6147)", "--nb-line": "#173828", "--nb-good": "#f3f4f1" },
};

const pointAt = (size: number, index: number): Point => ({ row: Math.floor(index / size), col: index % size });
const same = (a: Point | null, b: Point) => a !== null && a.row === b.row && a.col === b.col;

export default function StonesGame({ slug }: GameProps) {
  const game = GAMES[slug];
  const [history, setHistory] = useState<GameState[]>(() => [newGame(game.variant, game.size)]);
  const [round, setRound] = useState(0);
  const [mode, setMode] = useState<Mode>(game.friendOnly ? "friend" : "computer");
  const [level, setLevel] = useState<Level>(2);
  const [human, setHuman] = useState<Stone>("black");
  const [selected, setSelected] = useState<Point | null>(null);
  const [wins, setWins] = useState<Record<string, number>>({ black: 0, white: 0, draw: 0 });

  const state = history[history.length - 1];
  const { size } = state.settings;
  const playing = state.status === "playing";
  const thinking = playing && mode === "computer" && state.toPlay !== human;
  const { cell } = useGridNav(size, size * size, Math.floor((size * size) / 2));

  const restart = () => {
    setHistory([newGame(game.variant, game.size)]);
    setSelected(null);
    setRound(round + 1);
  };
  const play = (next: GameState) => {
    setHistory([...history, next]);
    setSelected(null);
    if (next.status !== "playing") setWins((old) => ({ ...old, [next.winner ?? "draw"]: old[next.winner ?? "draw"] + 1 }));
  };

  useDelayed(thinking ? `${round}-${history.length}` : null, 400, () => play(act(state, chooseAction(state, level))));

  const press = (point: Point) => {
    if (!playing || thinking) return;
    const owner = state.board[point.row * size + point.col];
    if (turnChoices(state)?.kind === "move") {
      if (owner === state.toPlay) setSelected(same(selected, point) ? null : point);
      else if (selected && pieceMoves(state, selected).some((to) => same(to, point))) play(act(state, { from: selected, to: point }));
      return;
    }
    const next = act(state, { to: point });
    if (next !== state) play(next);
  };

  /** Back to the position before your last move. */
  const undo = () => {
    let keep = history.length - 1;
    while (mode === "computer" && keep > 1 && history[keep - 1].toPlay !== human) keep--;
    setHistory(history.slice(0, Math.max(keep, 1)));
    setSelected(null);
    setRound(round + 1);
  };

  const nameOf = (stone: Stone) => game.names[stone === "black" ? 0 : 1];
  const isYou = (stone: Stone) => mode === "computer" && stone === human;

  const status = () => {
    if (state.status === "draw") return "It's a draw";
    if (state.winner) return mode === "friend" ? `${nameOf(state.winner)} wins!` : isYou(state.winner) ? "You win!" : "The computer wins";
    const before = history[history.length - 2];
    const last = state.moves.at(-1);
    // Reversi hands the turn straight back when the other side has nowhere to play.
    const skipped =
      slug === "reversi" && before?.toPlay === state.toPlay ? `${nameOf(state.toPlay === "black" ? "white" : "black")} had no move. ` : last?.kind === "pass" ? `${nameOf(last.stone)} passed. ` : "";
    if (thinking) return `${skipped}The computer is thinking…`;
    const who = mode === "friend" ? `${nameOf(state.toPlay)} to play` : `Your turn, you are ${nameOf(human)}`;
    if (state.pendingRemoval) return `Mill! ${mode === "friend" ? nameOf(state.toPlay) : "You"} may remove a piece`;
    return skipped + who;
  };

  const stats = (): (readonly [string, number])[] => {
    if (slug === "reversi") {
      const count = discCount(state.board);
      return [["Black", count.black], ["White", count.white]];
    }
    if (slug === "go") {
      const area = scoreArea(state.board, size);
      return playing ? [["Black took", state.captures.black], ["White took", state.captures.white]] : [["Black", area.black], ["White + komi", area.white + KOMI]];
    }
    if (slug === "nine-mens-morris") return (["black", "white"] as const).map((stone) => [`${nameOf(stone)} took`, state.captures[stone]]);
    const label = (stone: Stone) => (mode === "friend" ? `${nameOf(stone)} won` : isYou(stone) ? "You won" : "Computer won");
    return [[label("black"), wins.black], [label("white"), wins.white], ["Draws", wins.draw]];
  };

  const svg = boardSvg(state, { title: "", legal: game.hints && !thinking, selected: selected ?? undefined });
  const viewBox = /viewBox="([^"]+)"/.exec(svg)?.[1] ?? "";
  const lattice = slug === "hex" || slug === "chinese-checkers";
  const where = ({ row, col }: Point) => (lattice ? { cx: col + row / 2, cy: (row * Math.sqrt(3)) / 2 } : { cx: col, cy: row });

  return (
    <GameLayout
      status={status()}
      stats={stats()}
      over={!playing}
      onRestart={restart}
      options={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="chip disabled:opacity-40" disabled={history.length < 2 || thinking || !playing} onClick={undo}>
              Undo
            </button>
            {slug === "go" && (
              <button type="button" className="chip disabled:opacity-40" disabled={!canPass(state)} onClick={() => play(passTurn(state))}>
                Pass
              </button>
            )}
          </div>
          {!game.friendOnly && (
            <ModeChoice
              value={mode}
              onChange={(next) => {
                setMode(next);
                restart();
              }}
            />
          )}
          {mode === "computer" && (
            <>
              <Choice label="Computer" value={level} onChange={setLevel} options={[[1, "Easy"], [2, "Medium"], [3, "Hard"]]} />
              <Choice
                label="You play"
                value={human}
                onChange={(next) => {
                  setHuman(next);
                  restart();
                }}
                options={[["black", `${game.names[0]}, first`], ["white", `${game.names[1]}, second`]]}
              />
            </>
          )}
        </>
      }
    >
      <div className="overflow-x-auto">
        <div data-grid className="relative mx-auto max-w-[min(38rem,max(20rem,100svh-19rem))] overflow-hidden rounded-[var(--radius)] border border-black/20 bg-(--nb-wood)" style={{ "--nb-wood-deep": "transparent", ...SKINS[game.skin], minWidth: game.minWidth } as CSSProperties}>
          {/* Drawn by the rules library from numbers only, so there is no outside text in this markup. */}
          <div aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
          <svg viewBox={viewBox} className="absolute inset-0 size-full" role="group" aria-label="Board">
            {state.board.map((owner, index) => {
              if (owner === "blocked") return null;
              const point = pointAt(size, index);
              const { cx, cy } = where(point);
              const held = owner === "black" ? nameOf("black") : owner === "white" ? nameOf("white") : "empty";
              return (
                <g key={index}>
                  {game.marks && owner === "black" && <path d={`M${cx - 0.27} ${cy - 0.27}l.54 .54m0 -.54l-.54 .54`} stroke="var(--foreground)" strokeWidth="0.12" strokeLinecap="round" />}
                  {game.marks && owner === "white" && <circle cx={cx} cy={cy} r="0.28" fill="none" stroke="var(--signal)" strokeWidth="0.12" />}
                  <circle
                    {...cell(index)}
                    cx={cx}
                    cy={cy}
                    r="0.49"
                    role="button"
                    aria-label={`Row ${point.row + 1}, column ${point.col + 1}, ${held}`}
                    className="cursor-pointer touch-manipulation fill-transparent outline-none hover:fill-foreground/10 focus-visible:stroke-signal"
                    strokeWidth="0.07"
                    onClick={() => press(point)}
                    onKeyUp={(event) => {
                      if (event.key === "Enter" || event.key === " ") press(point);
                    }}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      {playing && !thinking && actionsOf(state).length === 0 && <p className="mt-3 text-sm text-muted-foreground">No move is possible. Pass to continue.</p>}
    </GameLayout>
  );
}
