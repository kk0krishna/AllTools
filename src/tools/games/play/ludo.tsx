"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, useDelayed, useGameKeys, type GameProps } from "../kit";
import { chooseToken, COLOURS, HOME, LANES, movable, moveToken, newLudo, passTurn, SAFE, squareOf, STARTS, TRACK, type Colour } from "../logic/ludo";
import { randomInt } from "../logic/random";
import { Die } from "./die";

const PAINT = ["#d21f2b", "#2f8f5a", "#e3a81f", "#3566c2"];
/** Corner of each colour's yard, and the middle of the board where its tokens finish. */
const YARDS = [[0, 0], [9, 0], [9, 9], [0, 9]];
const FINISH = [[6.35, 7], [7, 6.35], [7.65, 7], [7, 7.65]];

/** Who plays: with one person the other three are computers, with two they sit opposite each other. */
const TABLES = {
  three: { people: [0], playing: [0, 1, 2, 3] },
  one: { people: [0], playing: [0, 2] },
  friend: { people: [0, 2], playing: [0, 2] },
  four: { people: [0, 2], playing: [0, 1, 2, 3] },
} as const satisfies Record<string, { people: readonly Colour[]; playing: readonly Colour[] }>;
type Table = keyof typeof TABLES;

function placeOf(colour: Colour, index: number, progress: number): readonly [number, number] {
  if (progress === -1) {
    const [x, y] = YARDS[colour];
    return [x + 1.5 + (index % 2) * 2, y + 1.5 + Math.floor(index / 2) * 2];
  }
  if (progress === HOME) return [FINISH[colour][0] + ((index % 2) - 0.5) * 0.4, FINISH[colour][1] + (Math.floor(index / 2) - 0.5) * 0.4] as const;
  const square = squareOf(colour, progress);
  return square === null ? LANES[colour][progress - 51] : TRACK[square];
}

export default function LudoGame({}: GameProps) {
  const [table, setTable] = useState<Table>("three");
  const [game, setGame] = useState(() => newLudo(TABLES.three.playing));
  const [roll, setRoll] = useState<number | null>(null);
  const [steps, setSteps] = useState(0);
  const [note, setNote] = useState("");

  const people: readonly Colour[] = TABLES[table].people;
  const human = people.includes(game.turn);
  const options = roll === null ? [] : movable(game, roll);
  const over = game.winner !== null;

  const update = (next: typeof game, text = "") => {
    setGame(next);
    setRoll(null);
    setSteps(steps + 1);
    setNote(text);
  };
  const restart = (next = table) => {
    setTable(next);
    update(newLudo(TABLES[next].playing));
  };
  const throwDie = () => {
    if (over || roll !== null) return;
    setRoll(1 + randomInt(6));
    setSteps(steps + 1);
  };
  const move = (index: number) => {
    if (roll === null || !options.includes(index)) return;
    const { game: next, captured } = moveToken(game, index, roll);
    update(next, captured ? `${COLOURS[game.turn]} sends a token home!` : "");
  };

  // Computers roll and move; a roll with no choice, or none at all, plays itself for everyone.
  useDelayed(!over && !human && roll === null ? `roll${steps}` : null, 600, throwDie);
  useDelayed(!over && roll !== null && options.length === 0 ? `pass${steps}` : null, 900, () => update(passTurn(game), `${COLOURS[game.turn]} cannot move`));
  useDelayed(!over && roll !== null && options.length > 0 && (!human || options.length === 1) ? `move${steps}` : null, human ? 450 : 700, () => move(human ? options[0] : chooseToken(game, roll!)));

  useGameKeys((event) => {
    const index = Number(event.key) - 1;
    if (event.key === " " || event.key === "Enter") {
      if (human) throwDie();
    } else if (index >= 0 && index < 4 && human) move(index);
    else return false;
    return true;
  });

  const who = COLOURS[game.turn];
  const you = people.length === 1;
  const status = over
    ? you && people.includes(game.winner!)
      ? "All four home. You win!"
      : `${COLOURS[game.winner!]} wins!`
    : `${note ? `${note}. ` : ""}${human ? (roll === null ? `${you ? "Your turn" : who}: roll` : options.length > 1 ? "Choose a token" : `${who} rolled ${roll}`) : `${who} is playing…`}`;

  // Tokens on the same square fan out so each can be seen and pressed.
  const tokens = game.playing.flatMap((colour) => game.tokens[colour].map((progress, index) => ({ colour, index, progress, place: placeOf(colour, index, progress) })));
  return (
    <GameLayout
      status={status}
      stats={game.playing.map((colour) => [COLOURS[colour], `${game.tokens[colour].filter((progress) => progress === HOME).length}/4`] as const)}
      over={over}
      onRestart={() => restart()}
      options={
        <>
          <button type="button" aria-label={roll === null ? "Roll the die" : `Rolled ${roll}`} disabled={!human || roll !== null || over} onClick={throwDie} className="flex items-center gap-3 rounded-[var(--radius)] border-2 p-2 pr-4 font-semibold disabled:opacity-70" style={{ borderColor: PAINT[game.turn] }}>
            <Die key={steps} value={roll ?? 6} className={cn("w-14", roll !== null && "animate-in duration-300 spin-in-180 zoom-in-50")} />
            {human && roll === null && !over ? "Roll" : who}
          </button>
          <Choice label="Players" value={table} onChange={restart} options={[["three", "You and 3 computers"], ["one", "You and 1 computer"], ["friend", "2 players"], ["four", "2 players, 2 computers"]]} />
        </>
      }
    >
      <div className="mx-auto max-w-(--board)">
        <svg viewBox="-0.1 -0.1 15.2 15.2" className="block w-full rounded-[var(--radius)] border border-border bg-card" role="group" aria-label="Ludo board">
          {YARDS.map(([x, y], colour) => (
            <g key={colour}>
              <rect x={x} y={y} width="6" height="6" rx="0.5" fill={PAINT[colour]} opacity={game.playing.includes(colour as Colour) ? 1 : 0.25} />
              <rect x={x + 0.9} y={y + 0.9} width="4.2" height="4.2" rx="0.6" className="fill-card" />
            </g>
          ))}
          {TRACK.map(([x, y], square) => {
            const start = STARTS.indexOf(square);
            return (
              <g key={square}>
                <rect x={x + 0.03} y={y + 0.03} width="0.94" height="0.94" rx="0.12" className="fill-background stroke-border" strokeWidth="0.04" style={start === -1 ? undefined : { fill: PAINT[start] }} />
                {SAFE.has(square) && start === -1 && <path d={`M${x + 0.5} ${y + 0.2}l.09 .2 .21 .02 -.16 .15 .05 .21 -.19 -.11 -.19 .11 .05 -.21 -.16 -.15 .21 -.02z`} className="fill-muted-foreground" />}
              </g>
            );
          })}
          {LANES.map((lane, colour) => lane.map(([x, y]) => <rect key={`${x},${y}`} x={x + 0.03} y={y + 0.03} width="0.94" height="0.94" rx="0.12" fill={PAINT[colour]} opacity="0.65" />))}
          {["M6 6v3L7.5 7.5z", "M6 6h3L7.5 7.5z", "M9 6v3L7.5 7.5z", "M6 9h3L7.5 7.5z"].map((shape, colour) => (
            <path key={shape} d={shape} fill={PAINT[colour]} />
          ))}
          {tokens.map(({ colour, index, progress, place: [x, y] }) => {
            const same = tokens.filter((token) => token.place[0] === x && token.place[1] === y);
            const at = same.findIndex((token) => token.colour === colour && token.index === index);
            const shift = same.length > 1 ? (at - (same.length - 1) / 2) * 0.28 : 0;
            const ready = human && colour === game.turn && options.includes(index);
            return (
              <g
                key={`${colour}-${index}`}
                role="button"
                tabIndex={ready ? 0 : -1}
                aria-label={`${COLOURS[colour]} token ${index + 1}, ${progress === -1 ? "in the yard" : progress === HOME ? "home" : `${progress + 1} steps on`}${ready ? ", can move" : ""}`}
                aria-disabled={!ready}
                onClick={() => ready && move(index)}
                onKeyDown={(event) => {
                  if (ready && (event.key === "Enter" || event.key === " ")) {
                    event.stopPropagation();
                    move(index);
                  }
                }}
                className={cn("outline-none transition-transform duration-300", ready && "cursor-pointer focus-visible:[&>circle:first-child]:stroke-signal")}
                style={{ transform: `translate(${x + 0.5 + shift}px, ${y + 0.5 - shift * 0.4}px)` }}
              >
                <circle r={ready ? 0.56 : 0.4} fill={ready ? "var(--foreground)" : "rgb(0 0 0 / 0.35)"} className={ready ? "animate-pulse" : ""} />
                <circle r="0.36" fill={PAINT[colour]} stroke="#ffffff" strokeWidth="0.08" />
                <text y="0.13" textAnchor="middle" fontSize="0.36" fontWeight="700" fill="#ffffff">
                  {index + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </GameLayout>
  );
}
