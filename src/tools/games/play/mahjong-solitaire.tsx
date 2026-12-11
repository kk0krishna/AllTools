"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatTime, GameLayout, useBest, useGameKeys, useTicker, type GameProps } from "../kit";
import { dealMahjong, findPair, isFree, MAHJONG_COLS, MAHJONG_ROWS, PLACES, reshuffle } from "../logic/tiles";

const TILE = { w: 10, h: 13 };
const DEPTH = 1.1;
const VIEW = { w: MAHJONG_COLS * TILE.w + 5, h: MAHJONG_ROWS * TILE.h + 5 };
const WINDS = ["E", "S", "W", "N"];
const WIND_NAMES = ["east wind", "south wind", "west wind", "north wind"];
const DRAGONS = [["red dragon", "#c4161c"], ["green dragon", "#1f7a4d"], ["white dragon", "#3566c2"]] as const;

/** Faces 0-8 dots, 9-17 bamboo, 18-26 numbers, 27-30 winds, 31-33 dragons, 34 flower, 35 season. */
const nameOf = (face: number) => (face < 27 ? `${(face % 9) + 1} of ${["dots", "bamboo", "numbers"][Math.floor(face / 9)]}` : face < 31 ? WIND_NAMES[face - 27] : face < 34 ? DRAGONS[face - 31][0] : face === 34 ? "flower" : "season");

const SPOTS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8], [0, 1, 2, 4, 6, 7, 8], [0, 1, 2, 3, 5, 6, 7, 8], [0, 1, 2, 3, 4, 5, 6, 7, 8]];

function Face({ face }: { face: number }) {
  const number = (face % 9) + 1;
  const label = (text: string, colour: string, size = 7) => (
    <text x="4.7" y={6.2 + size * 0.36} textAnchor="middle" fontSize={size} fontWeight="700" fill={colour}>
      {text}
    </text>
  );
  if (face < 18) {
    const bamboo = face >= 9;
    return (
      <g>
        {SPOTS[number - 1].map((spot) => {
          const [x, y] = [2 + (spot % 3) * 2.7, 2.6 + Math.floor(spot / 3) * 3.6];
          return bamboo ? <rect key={spot} x={x - 0.55} y={y - 1.35} width="1.1" height="2.7" rx="0.5" fill={spot === 4 ? "#c4161c" : "#1f7a4d"} /> : <circle key={spot} cx={x} cy={y} r="1.15" fill={["#3566c2", "#c4161c", "#1f7a4d"][spot % 3]} stroke="#ffffff" strokeWidth="0.25" />;
        })}
      </g>
    );
  }
  if (face < 27) return <g>{label(String(number), "#111614", 7.5)}<path d="M2.4 10.6h4.6" stroke="#c4161c" strokeWidth="0.9" strokeLinecap="round" /></g>;
  if (face < 31) return label(WINDS[face - 27], "#111614");
  if (face < 34) return <rect x="1.9" y="2.6" width="5.6" height="7.2" rx="1" fill={face === 33 ? "none" : DRAGONS[face - 31][1]} stroke={DRAGONS[face - 31][1]} strokeWidth="1" />;
  if (face === 34) {
    return (
      <g>
        {[0, 72, 144, 216, 288].map((turn) => (
          <ellipse key={turn} cx="4.7" cy="4" rx="1.25" ry="2.1" fill="#d6568c" transform={`rotate(${turn} 4.7 6.2)`} />
        ))}
        <circle cx="4.7" cy="6.2" r="1.1" fill="#e3b01f" />
      </g>
    );
  }
  return (
    <g stroke="#c27c0e" strokeWidth="0.8" strokeLinecap="round">
      <circle cx="4.7" cy="6.2" r="1.8" fill="#e3b01f" stroke="none" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
        <path key={turn} d="M4.7 3.4v-1.2" transform={`rotate(${turn} 4.7 6.2)`} />
      ))}
    </g>
  );
}

const all = () => new Set(PLACES.keys());

export default function MahjongSolitaire({ slug }: GameProps) {
  const [faces, setFaces] = useState(dealMahjong);
  const [left, setLeft] = useState<ReadonlySet<number>>(all);
  const [taken, setTaken] = useState<[number, number][]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [hint, setHint] = useState<readonly number[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [best, report] = useBest(slug, "lower");

  const won = left.size === 0;
  const pair = won ? null : findPair(faces, left);
  useTicker(!won && left.size < PLACES.length, 1000, () => setSeconds((old) => old + 1));

  const restart = () => {
    setFaces(dealMahjong());
    setLeft(all());
    setTaken([]);
    setChosen(null);
    setHint([]);
    setSeconds(0);
  };
  const press = (tile: number) => {
    setHint([]);
    if (!isFree(left, tile)) return;
    if (chosen === null || chosen === tile || faces[chosen] !== faces[tile]) {
      setChosen(chosen === tile ? null : tile);
      return;
    }
    const next = new Set(left);
    next.delete(chosen);
    next.delete(tile);
    setLeft(next);
    setTaken([...taken, [chosen, tile]]);
    setChosen(null);
    if (next.size === 0) report(seconds);
  };
  const undo = () => {
    const last = taken.at(-1);
    if (!last) return;
    setLeft(new Set([...left, ...last]));
    setTaken(taken.slice(0, -1));
    setChosen(null);
  };
  const mix = () => {
    const next = reshuffle(faces, left);
    if (next) setFaces(next);
    else undo();
    setTaken(next ? [] : taken.slice(0, -1));
    setChosen(null);
  };
  useGameKeys((event) => {
    const key = event.key.toLowerCase();
    if (key === "h" && pair) setHint(pair);
    else if (key === "u") undo();
    else return false;
    return true;
  });

  return (
    <GameLayout
      status={won ? `Board cleared in ${formatTime(seconds)}. You win!` : pair ? "Match two free tiles" : "No pairs left. Mix the tiles or undo"}
      stats={[["Tiles", left.size], ["Time", formatTime(seconds)], ["Best", best === null ? "–" : formatTime(best)]]}
      over={won}
      onRestart={restart}
      restartLabel="New board"
      options={
        <div className="flex flex-wrap gap-2">
          <button type="button" className="chip disabled:opacity-40" disabled={!pair} onClick={() => pair && setHint(pair)}>
            Hint
          </button>
          <button type="button" className="chip disabled:opacity-40" disabled={taken.length === 0} onClick={undo}>
            Undo
          </button>
          <button type="button" className="chip" aria-pressed={!pair && !won} disabled={won} onClick={mix}>
            Mix tiles
          </button>
        </div>
      }
    >
      <div className="mx-auto" style={{ maxWidth: `min(100%, calc(var(--board-room) * ${VIEW.w / VIEW.h}))` }}>
        <svg viewBox={`-1 -4.6 ${VIEW.w} ${VIEW.h + 3}`} role="group" aria-label="Tiles" className="block w-full">
          {PLACES.map(({ x, y, layer }, tile) => {
            if (!left.has(tile)) return null;
            const free = isFree(left, tile);
            const marked = chosen === tile || hint.includes(tile);
            return (
              <g
                key={tile}
                role="button"
                tabIndex={free ? 0 : -1}
                aria-label={`${nameOf(faces[tile])}${free ? "" : ", blocked"}`}
                aria-pressed={chosen === tile}
                aria-disabled={!free}
                transform={`translate(${x * TILE.w + layer * DEPTH} ${y * TILE.h - layer * DEPTH})`}
                onClick={() => press(tile)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  event.stopPropagation();
                  press(tile);
                }}
                className={cn("outline-none", free && "cursor-pointer focus-visible:[&>rect]:stroke-signal")}
              >
                <path d={`M0 1L-${DEPTH} ${1 + DEPTH}V${TILE.h - 0.4 + DEPTH}H${TILE.w - 1.4 - DEPTH}L${TILE.w - 0.6} ${TILE.h - 0.6}z`} fill="#8f7146" />
                <rect width={TILE.w - 0.6} height={TILE.h - 0.6} rx="1.1" fill={marked ? "#ffe08a" : free ? "#fffdf6" : "#d8d2c2"} stroke={marked ? "#d21f2b" : "#8f7146"} strokeWidth={marked ? 0.7 : 0.3} />
                <g opacity={free ? 1 : 0.6}>
                  <Face face={faces[tile]} />
                </g>
              </g>
            );
          })}
        </svg>
      </div>
    </GameLayout>
  );
}
