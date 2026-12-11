"use client";

/** Chess. Rules come from chess.js and the computer's moves from js-chess-engine. */
import { useMemo, useState } from "react";
import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";
import { ai } from "js-chess-engine";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, ModeChoice, useDelayed, useGridNav, type GameProps, type Mode } from "../kit";

// The text variation sign stops phones from drawing the pawn as an emoji.
const GLYPHS: Record<PieceSymbol, string> = { k: "♚︎", q: "♛︎", r: "♜︎", b: "♝︎", n: "♞︎", p: "♟︎" };
const NAMES: Record<PieceSymbol, string> = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
const VALUES: Record<PieceSymbol, number> = { k: 0, q: 9, r: 5, b: 3, n: 3, p: 1 };
const SIDES = { w: "White", b: "Black" } as const;
const PROMOTIONS = ["q", "r", "b", "n"] as const;

type Level = 1 | 2 | 3;

function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  return (
    <span
      aria-hidden
      className="leading-none [paint-order:stroke]"
      style={{
        fontFamily: '"Segoe UI Symbol", "Noto Sans Symbols 2", "Apple Symbols", sans-serif',
        color: color === "w" ? "#fffdf7" : "#17120c",
        WebkitTextStroke: color === "w" ? "0.09em #2b2118" : "0.03em #f1e3c8",
      }}
    >
      {GLYPHS[type]}
    </span>
  );
}

export default function ChessGame({}: GameProps) {
  const [moves, setMoves] = useState<string[]>([]);
  const [round, setRound] = useState(0);
  const [mode, setMode] = useState<Mode>("computer");
  const [level, setLevel] = useState<Level>(1);
  const [human, setHuman] = useState<Color>("w");
  const [selected, setSelected] = useState<Square | null>(null);
  const [promoting, setPromoting] = useState<{ from: Square; to: Square } | null>(null);
  const { cell } = useGridNav(8, 64, 52);

  // Replayed from the move list, so repetition and the fifty-move rule are counted properly.
  const game = useMemo(() => {
    const replay = new Chess();
    moves.forEach((move) => replay.move(move));
    return replay;
  }, [moves]);

  const over = game.isGameOver();
  const turn = game.turn();
  const thinking = !over && mode === "computer" && turn !== human;
  const last = game.history({ verbose: true }).at(-1);
  const targets = selected ? game.moves({ square: selected, verbose: true }) : [];
  const flipped = mode === "computer" && human === "b";

  const clear = () => {
    setSelected(null);
    setPromoting(null);
  };
  const restart = () => {
    setMoves([]);
    setRound(round + 1);
    clear();
  };
  const play = (from: string, to: string, promotion: PieceSymbol = "q") => {
    const next = new Chess(game.fen());
    setMoves([...moves, next.move({ from, to, promotion }).san]);
    clear();
  };

  useDelayed(thinking ? `${round}-${moves.length}` : null, 350, () => {
    const [from, to] = Object.entries(ai(game.fen(), { level, play: false, randomness: level === 1 ? 60 : 15 }).move)[0];
    play(from.toLowerCase(), to.toLowerCase());
  });

  const press = (square: Square) => {
    if (over || thinking) return;
    const target = targets.find((move) => move.to === square);
    if (target?.promotion) setPromoting({ from: target.from, to: target.to });
    else if (target) play(target.from, target.to);
    else {
      setSelected(game.get(square)?.color === turn && square !== selected ? square : null);
      setPromoting(null);
    }
  };

  const status = () => {
    if (game.isCheckmate()) {
      const winner = turn === "w" ? "b" : "w";
      return `Checkmate. ${mode === "friend" ? `${SIDES[winner]} wins!` : winner === human ? "You win!" : "The computer wins"}`;
    }
    if (game.isStalemate()) return "Draw by stalemate";
    if (game.isThreefoldRepetition()) return "Draw: the same position three times";
    if (game.isInsufficientMaterial()) return "Draw: too few pieces to mate";
    if (over) return "Draw by the fifty-move rule";
    if (promoting) return "Choose a piece for your pawn";
    const check = game.isCheck() ? "Check! " : "";
    if (thinking) return `${check}The computer is thinking…`;
    return check + (mode === "friend" ? `${SIDES[turn]} to move` : "Your move");
  };

  const pieces = game.board().flat().filter((piece) => piece !== null);
  const worth = (color: Color) => pieces.reduce((sum, piece) => sum + (piece.color === color ? VALUES[piece.type] : 0), 0);
  const squares = game.board().flatMap((row, r) => row.map((piece, c) => ({ piece, square: `${"abcdefgh"[c]}${8 - r}` as Square, dark: (r + c) % 2 === 1 })));
  const shown = flipped ? [...squares].reverse() : squares;

  return (
    <GameLayout
      status={status()}
      stats={[["Move", Math.floor(moves.length / 2) + 1], ["White ahead by", worth("w") - worth("b")]]}
      over={over}
      onRestart={restart}
      options={
        <>
          {promoting && (
            <div role="group" aria-label="Promote to" className="flex gap-2">
              {PROMOTIONS.map((type) => (
                <button key={type} type="button" aria-label={NAMES[type]} className="icon-button size-12! bg-[#b88a5a] text-3xl" onClick={() => play(promoting.from, promoting.to, type)}>
                  <Piece type={type} color={turn} />
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="chip disabled:opacity-40"
            disabled={moves.length === 0 || thinking || (mode === "computer" && moves.length === 1 && human === "b")}
            onClick={() => {
              // With the computer, step back over its reply as well.
              setMoves(moves.slice(0, mode === "computer" && turn === human ? -2 : -1));
              setRound(round + 1);
              clear();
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
              <Choice label="Computer" value={level} onChange={setLevel} options={[[1, "Easy"], [2, "Medium"], [3, "Hard"]]} />
              <Choice
                label="You play"
                value={human}
                onChange={(next) => {
                  setHuman(next);
                  restart();
                }}
                options={[["w", "White"], ["b", "Black"]]}
              />
            </>
          )}
          {moves.length > 0 && (
            <div>
              <p className="meta mb-2">Moves</p>
              <p className="max-h-32 overflow-y-auto font-mono text-sm leading-6 text-muted-foreground">
                {moves.map((move, index) => `${index % 2 === 0 ? `${index / 2 + 1}. ` : ""}${move}`).join(" ")}
              </p>
            </div>
          )}
        </>
      }
    >
      <div data-grid className="mx-auto grid max-w-[min(36rem,max(20rem,100svh-19rem))] grid-cols-8 overflow-hidden rounded-[var(--radius)] border border-border [container-type:inline-size]">
        {shown.map(({ piece, square, dark }, index) => {
          const target = targets.find((move) => move.to === square);
          const inCheck = game.isCheck() && piece?.type === "k" && piece.color === turn;
          return (
            <button
              key={square}
              type="button"
              {...cell(index)}
              aria-label={`${square}${piece ? `, ${SIDES[piece.color]} ${NAMES[piece.type]}` : ""}${target ? ", can move here" : ""}`}
              aria-pressed={square === selected}
              onClick={() => press(square)}
              className={cn(
                "relative grid aspect-square touch-manipulation place-items-center text-[10cqw] focus-visible:z-10 focus-visible:-outline-offset-2",
                dark ? "bg-[#b88a5a] dark:bg-[#8a6543]" : "bg-[#f0dcb8] dark:bg-[#cbb28a]",
                (square === last?.from || square === last?.to) && "shadow-[inset_0_0_0_100px_rgb(255_214_0/0.28)]",
                square === selected && "shadow-[inset_0_0_0_100px_rgb(47_125_109/0.55)]",
                inCheck && "shadow-[inset_0_0_0_100px_rgb(210_31_43/0.6)]",
              )}
            >
              {piece && <Piece type={piece.type} color={piece.color} />}
              {target && <span aria-hidden className={cn("absolute rounded-full", piece ? "inset-[4%] border-[0.6cqw] border-[#1d6b41]/80" : "size-[28%] bg-[#1d6b41]/70")} />}
            </button>
          );
        })}
      </div>
    </GameLayout>
  );
}
