"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Choice, GameLayout, useBest, useDelayed, useGameKeys, type GameProps } from "../kit";
import { randomInt } from "../logic/random";

const PADS = [
  { name: "Red", tone: 330, look: "bg-chart-1 rounded-tl-[40%]" },
  { name: "Green", tone: 392, look: "bg-chart-3 rounded-tr-[40%]" },
  { name: "Amber", tone: 494, look: "bg-chart-4 rounded-bl-[40%]" },
  { name: "Blue", tone: 587, look: "bg-chart-5 rounded-br-[40%]" },
];
const TONE_SECONDS = 0.28;

type Phase = "idle" | "watch" | "repeat" | "over";

export default function PatternEcho({ slug }: GameProps) {
  const [sequence, setSequence] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  /** Place in the sequence: half-steps while showing, whole steps while repeating. */
  const [at, setAt] = useState(0);
  const [pressed, setPressed] = useState<number | null>(null);
  const [presses, setPresses] = useState(0);
  const [sound, setSound] = useState(0);
  const [best, report] = useBest(slug);
  const audio = useRef<AudioContext | null>(null);
  useEffect(() => () => void audio.current?.close(), []);

  const beep = (pad: number) => {
    if (!sound) return;
    audio.current ??= new AudioContext();
    const context = audio.current;
    const wave = context.createOscillator();
    const volume = context.createGain();
    wave.frequency.value = PADS[pad].tone;
    volume.gain.setValueAtTime(0.15, context.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, context.currentTime + TONE_SECONDS);
    wave.connect(volume).connect(context.destination);
    wave.start();
    wave.stop(context.currentTime + TONE_SECONDS);
  };

  const showNext = (steps: number[]) => {
    setSequence([...steps, randomInt(PADS.length)]);
    setAt(-1);
    setPhase("watch");
  };

  // Odd half-steps are the dark gap between two lights.
  const pace = Math.max(420 - sequence.length * 15, 220);
  useDelayed(phase === "watch" ? `${sequence.length}:${at}` : null, at === -1 ? 700 : pace, () => {
    const next = at + 1;
    if (next >= sequence.length * 2) {
      setPhase("repeat");
      setAt(0);
      return;
    }
    setAt(next);
    if (next % 2 === 0) beep(sequence[next / 2]);
  });
  useDelayed(pressed === null ? null : presses, 180, () => setPressed(null));

  const press = (pad: number) => {
    if (phase !== "repeat") return;
    setPressed(pad);
    setPresses(presses + 1);
    beep(pad);
    if (pad !== sequence[at]) {
      setPhase("over");
      report(sequence.length - 1);
    } else if (at + 1 === sequence.length) showNext(sequence);
    else setAt(at + 1);
  };

  useGameKeys((event) => {
    const pad = Number(event.key) - 1;
    if (!(pad in PADS)) return false;
    press(pad);
    return true;
  });

  const lit = phase === "watch" && at >= 0 && at % 2 === 0 ? sequence[at / 2] : pressed;
  const done = Math.max(sequence.length - 1, 0);
  return (
    <GameLayout
      status={{ idle: "Press Start and watch the pads", watch: "Watch…", repeat: `Your turn: ${at} of ${sequence.length}`, over: `Wrong pad. You repeated ${done}` }[phase]}
      stats={[["Round", sequence.length], ["Best", best ?? 0]]}
      over={phase === "over"}
      onRestart={() => showNext([])}
      restartLabel={phase === "idle" ? "Start" : "Restart"}
      options={<Choice label="Sound" value={sound} onChange={setSound} options={[[0, "Off"], [1, "On"]]} />}
    >
      <div className="mx-auto grid max-w-[min(30rem,var(--board))] grid-cols-2 gap-3">
        {PADS.map((pad, index) => (
          <button
            key={pad.name}
            type="button"
            aria-label={`${pad.name}, pad ${index + 1}`}
            aria-disabled={phase !== "repeat"}
            onClick={() => press(index)}
            className={cn(
              "grid aspect-square touch-manipulation place-items-center rounded-2xl font-heading text-2xl font-semibold text-white transition-[opacity,scale] duration-100",
              pad.look,
              lit === index ? "scale-[1.03] opacity-100 ring-4 ring-foreground" : "opacity-40",
            )}
          >
            {index + 1}
          </button>
        ))}
      </div>
      <p aria-live="assertive" className="sr-only">
        {phase === "watch" && lit !== null ? PADS[lit].name : ""}
      </p>
    </GameLayout>
  );
}
