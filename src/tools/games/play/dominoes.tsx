"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { GameLayout, useDelayed, useGameKeys, useGridNav, type GameProps } from "../kit";
import { canPlayAny, chooseBone, dealDominoes, dominoResult, drawBone, endsFor, passBone, pipsIn, playBone, type Bone, type End } from "../logic/tiles";

const TARGET = 50;
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

function Half({ pips, tall }: { pips: number; tall: boolean }) {
  return (
    // Turned on its side, a six still reads along the bone.
    <span className={cn("grid aspect-square flex-1 grid-cols-3 grid-rows-3 p-[9%]", !tall && "rotate-90")}>
      {Array.from({ length: 9 }, (_, spot) => (
        <span key={spot} className={cn("size-[72%] place-self-center rounded-full", PIPS[pips].includes(spot) && "bg-[#111614]")} />
      ))}
    </span>
  );
}

function Tile({ bone, tall, className }: { bone: Bone; tall: boolean; className?: string }) {
  return (
    <span role="img" aria-label={`${bone[0]} and ${bone[1]}`} className={cn("flex shrink-0 rounded-md border border-black/30 bg-[#fffefb] shadow-sm", tall ? "flex-col divide-y" : "divide-x", "divide-black/30", className)}>
      <Half pips={bone[0]} tall={tall} />
      <Half pips={bone[1]} tall={tall} />
    </span>
  );
}

export default function Dominoes({}: GameProps) {
  const [game, setGame] = useState(() => dealDominoes(0));
  const [scores, setScores] = useState([0, 0]);
  const [steps, setSteps] = useState(0);
  const [choosing, setChoosing] = useState<Bone | null>(null);
  const [note, setNote] = useState("");
  const hand = game.hands[0];
  const { cell } = useGridNav(Math.max(hand.length, 1), Math.max(hand.length, 1));

  const result = dominoResult(game);
  const champion = scores.findIndex((score) => score >= TARGET);
  const over = champion !== -1;
  const yours = game.turn === 0 && !result;
  const canPlay = canPlayAny(game);

  const update = (next: typeof game, text = "") => {
    setGame(next);
    setChoosing(null);
    setNote(text);
    setSteps(steps + 1);
    const end = dominoResult(next);
    if (end && end.winner !== null) setScores(scores.map((score, who) => score + (who === end.winner ? end.points : 0)));
  };
  const press = (bone: Bone) => {
    if (!yours) return;
    const ends = endsFor(game, bone);
    // A bone that fits both ends needs a choice, unless the ends are the same.
    if (ends.length === 2 && game.line[0][0] !== game.line[game.line.length - 1][1]) setChoosing(bone === choosing ? null : bone);
    else if (ends.length > 0) update(playBone(game, bone, ends[0]));
  };
  const draw = () => {
    if (!yours || canPlay) return;
    if (game.stock.length > 0) update(drawBone(game), "You draw a bone");
    else update(passBone(game), "You pass");
  };
  useDelayed(game.turn === 1 && !result ? steps : null, 850, () => {
    const play = chooseBone(game);
    if (play) update(playBone(game, play.bone, play.end));
    else if (game.stock.length > 0) update(drawBone(game), "The computer draws");
    else update(passBone(game), "The computer passes");
  });
  useGameKeys((event) => {
    const key = event.key.toLowerCase();
    if (key === "d") draw();
    else if (choosing && (key === "l" || key === "r")) update(playBone(game, choosing, key === "l" ? "left" : "right"));
    else return false;
    return true;
  });

  const status = () => {
    if (over) return champion === 0 ? `You reach ${TARGET}. You win!` : "The computer wins the match";
    if (result) return result.winner === null ? "Blocked, and even. No points" : `${result.winner === 0 ? "You win" : "The computer wins"} the round for ${result.points}`;
    if (choosing) return "Which end?";
    if (!yours) return `${note ? `${note}. ` : ""}The computer is thinking…`;
    return `${note ? `${note}. ` : ""}${canPlay ? "Your turn" : game.stock.length > 0 ? "Nothing fits, so draw" : "Nothing fits, so pass"}`;
  };

  return (
    <GameLayout
      status={status()}
      stats={[["You", scores[0]], ["Computer", scores[1]], ["Its bones", game.hands[1].length], ["Boneyard", game.stock.length]]}
      over={over}
      onRestart={() => {
        setScores([0, 0]);
        setGame(dealDominoes(0));
        setNote("");
        setChoosing(null);
        setSteps(steps + 1);
      }}
      restartLabel="New match"
      options={<p className="max-w-[34ch] text-sm text-muted-foreground">First to {TARGET} points wins the match.</p>}
    >
      <div className="mx-auto max-w-(--wide) space-y-4 rounded-[var(--radius)] border border-border bg-[light-dark(#2f6b4d,#1d4532)] p-3 sm:p-5">
        <div className="flex justify-center gap-1" role="img" aria-label={`The computer holds ${game.hands[1].length} bones`}>
          {game.hands[1].map((bone, index) =>
            result ? <Tile key={index} bone={bone} tall className="w-7" /> : <span key={index} className="h-11 w-6 rounded border border-black/40 bg-[#fffefb]/80" />,
          )}
        </div>
        <div className="flex min-h-44 flex-wrap content-center items-center justify-center gap-x-px gap-y-2" aria-label="The line" role="group">
          {choosing && (
            <button type="button" className="grid h-11 w-16 place-items-center rounded-md border-2 border-dashed border-white font-semibold text-white" onClick={() => update(playBone(game, choosing, "left" satisfies End))}>
              ← Left
            </button>
          )}
          {game.line.length === 0 && <p className="text-white/80">Play any bone to begin</p>}
          {game.line.map((bone) => {
            const double = bone[0] === bone[1];
            return <Tile key={[...bone].sort().join()} bone={bone} tall={double} className={cn("animate-in duration-200 fade-in zoom-in-90", double ? "w-7 sm:w-9" : "w-14 sm:w-18")} />;
          })}
          {choosing && (
            <button type="button" className="grid h-11 w-16 place-items-center rounded-md border-2 border-dashed border-white font-semibold text-white" onClick={() => update(playBone(game, choosing, "right" satisfies End))}>
              Right →
            </button>
          )}
        </div>
        <div className="flex min-h-11 justify-center">
          {result && !over ? (
            <button type="button" className="rounded-full bg-[#fffefb] px-5 py-2 font-semibold text-[#111614]" onClick={() => update(dealDominoes(result.winner === 1 ? 1 : 0))}>
              Next round
            </button>
          ) : (
            yours &&
            !canPlay && (
              <button type="button" className="rounded-full bg-[#fffefb] px-5 py-2 font-semibold text-[#111614]" onClick={draw}>
                {game.stock.length > 0 ? "Draw a bone" : "Pass"}
              </button>
            )
          )}
        </div>
        <div data-grid className="flex flex-wrap justify-center gap-1.5">
          {hand.map((bone, index) => {
            const fits = yours && endsFor(game, bone).length > 0;
            return (
              <button key={bone.join()} type="button" {...cell(index)} aria-label={`${bone[0]} and ${bone[1]}${fits ? "" : ", does not fit"}`} aria-disabled={!fits} aria-pressed={choosing === bone} onClick={() => press(bone)} className={cn("rounded-md transition-transform", fits ? "-translate-y-1.5" : "opacity-55", choosing === bone && "ring-4 ring-signal")}>
                <Tile bone={bone} tall className="w-10 sm:w-12" />
              </button>
            );
          })}
        </div>
        <p className="text-center text-sm text-white/80">{pipsIn(hand)} pips in your hand</p>
      </div>
    </GameLayout>
  );
}
