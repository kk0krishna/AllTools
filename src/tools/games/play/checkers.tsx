"use client";

/** Checkers on the rapid-draughts engine (English rules), which also plays for the computer. */
import { useMemo, useState } from "react";
import { EnglishDraughts, EnglishDraughtsComputerFactory, type EnglishDraughtsGame } from "rapid-draughts/english";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, ModeChoice, useDelayed, useGridNav, type GameProps, type Mode } from "../kit";

type Move = EnglishDraughtsGame["moves"][number];
type Level = 1 | 3 | 6;
type Side = "dark" | "light";

const SIDES: Record<Side, string> = { dark: "Dark", light: "Light" };
const other = (side: Side): Side => (side === "dark" ? "light" : "dark");
// Its own lists: the library's default history is one array shared by every game.
const newBoard = () => EnglishDraughts.setup(undefined, { moves: [], boards: [] });

export default function Checkers({}: GameProps) {
  const [moves, setMoves] = useState<Move[]>([]);
  const [round, setRound] = useState(0);
  const [mode, setMode] = useState<Mode>("computer");
  const [level, setLevel] = useState<Level>(3);
  const [human, setHuman] = useState<Side>("dark");
  const [selected, setSelected] = useState<number | null>(null);
  const { cell } = useGridNav(8, 64);

  const game = useMemo(() => {
    const replay = newBoard();
    moves.forEach((move) => replay.move(move));
    return replay;
  }, [moves]);

  const over = game.status !== "playing";
  const turn = game.player as Side;
  const thinking = !over && mode === "computer" && turn !== human;
  const movable = over || thinking ? [] : game.moves;
  const capturing = movable.some((move) => move.captures.length > 0);
  const last = moves.at(-1);

  const restart = () => {
    setMoves([]);
    setSelected(null);
    setRound(round + 1);
  };

  useDelayed(thinking ? `${round}-${moves.length}` : null, 450, async () => {
    const move = await EnglishDraughtsComputerFactory.alphaBeta({ maxDepth: level })(game);
    if (move) setMoves((old) => (old === moves ? [...old, move] : old));
  });

  const press = (position: number) => {
    const move = movable.find(({ origin, destination }) => origin === selected && destination === position);
    if (move) {
      setMoves([...moves, move]);
      setSelected(null);
    } else {
      setSelected(movable.some(({ origin }) => origin === position) && position !== selected ? position : null);
    }
  };

  const status = () => {
    if (game.status === "draw") return "It's a draw";
    if (over) {
      const winner: Side = game.status === "dark_won" ? "dark" : "light";
      return mode === "friend" ? `${SIDES[winner]} wins!` : winner === human ? "You win!" : "The computer wins";
    }
    if (thinking) return "The computer is thinking…";
    return `${mode === "friend" ? `${SIDES[turn]} to move` : "Your move"}${capturing ? ". You must capture" : ""}`;
  };

  const count = (side: Side) => game.board.filter((square) => square.piece?.player === side).length;
  const board = game.board.map((square, index) => ({ ...square, index }));
  // Dark starts at the top of the engine's board, so turn it round for the player who holds dark.
  const shown = mode === "friend" || human === "dark" ? [...board].reverse() : board;

  return (
    <GameLayout
      status={status()}
      stats={[["Dark", count("dark")], ["Light", count("light")]]}
      over={over}
      onRestart={restart}
      options={
        <>
          <button
            type="button"
            className="chip disabled:opacity-40"
            disabled={thinking || moves.length < (mode === "computer" ? 2 : 1)}
            onClick={() => {
              setMoves(moves.slice(0, mode === "computer" && turn === human ? -2 : -1));
              setSelected(null);
              setRound(round + 1);
            }}
          >
            Undo
          </button>
          <ModeChoice
            value={mode}
            onChange={(next) => {
              setMode(next);
              restart();
            }}
          />
          {mode === "computer" && (
            <>
              <Choice label="Computer" value={level} onChange={setLevel} options={[[1, "Easy"], [3, "Medium"], [6, "Hard"]]} />
              <Choice
                label="You play"
                value={human}
                onChange={(next) => {
                  setHuman(next);
                  restart();
                }}
                options={[["dark", "Dark, first"], ["light", "Light, second"]]}
              />
            </>
          )}
        </>
      }
    >
      <div data-grid className="mx-auto grid max-w-[min(36rem,max(20rem,100svh-19rem))] grid-cols-8 overflow-hidden rounded-[var(--radius)] border border-border">
        {shown.map(({ dark, piece, position, index }, at) => {
          const target = movable.some(({ origin, destination }) => origin === selected && destination === position);
          const canMove = movable.some(({ origin }) => origin === position);
          return (
            <button
              key={index}
              type="button"
              {...cell(at)}
              aria-label={`Row ${Math.floor(at / 8) + 1}, column ${(at % 8) + 1}${piece ? `, ${SIDES[piece.player as Side]} ${piece.king ? "king" : "man"}` : ""}${target ? ", can move here" : canMove ? ", can move" : ""}`}
              aria-pressed={position !== undefined && position === selected}
              onClick={() => position !== undefined && press(position)}
              className={cn(
                "relative grid aspect-square touch-manipulation place-items-center focus-visible:z-10 focus-visible:-outline-offset-2",
                dark ? "bg-[#b88a5a] dark:bg-[#8a6543]" : "bg-[#f0dcb8] dark:bg-[#cbb28a]",
                position !== undefined && (position === last?.origin || position === last?.destination) && "shadow-[inset_0_0_0_100px_rgb(255_214_0/0.25)]",
              )}
            >
              {piece && (
                <span
                  className={cn(
                    "grid size-[78%] place-items-center rounded-full border-2 shadow-[inset_0_0_0_3px_rgb(255_255_255/0.12),0_2px_3px_rgb(0_0_0/0.35)]",
                    piece.player === "dark" ? "border-[#3d2a1b] bg-[#241a13] text-[#f0dcb8]" : "border-[#b5a78a] bg-[#fff9ea] text-[#5a4326]",
                    canMove && "ring-2 ring-[#1d6b41] ring-offset-0",
                    position === selected && "scale-110 ring-4",
                  )}
                >
                  {piece.king && <span className="text-[clamp(0.9rem,4cqw,1.6rem)] leading-none">♛&#xFE0E;</span>}
                </span>
              )}
              {target && <span aria-hidden className="absolute size-[30%] rounded-full bg-[#1d6b41]/80" />}
            </button>
          );
        })}
      </div>
      <p className="sr-only">{`${SIDES[other(turn)]} moved last.`}</p>
    </GameLayout>
  );
}
