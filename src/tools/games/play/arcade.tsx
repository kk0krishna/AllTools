"use client";

/** The frame every canvas game runs in: fixed 60 steps a second, keys, touch, pause, score and theme colours. */
import { useCallback, useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import { useTheme } from "@/hooks/useTheme";
import { ArrowPad, GameLayout, isForControl, ModeChoice, useBest, useSwipe, type Mode } from "../kit";

export type Key = "left" | "right" | "up" | "down" | "fire";

/** Theme colours, read from the page so games follow light and dark. */
export interface Colours {
  ink: string;
  paper: string;
  card: string;
  line: string;
  muted: string;
  red: string;
  green: string;
  amber: string;
  blue: string;
}

/** A running game. The frame steps and draws it; React only sees the numbers. */
export interface Sim {
  score: number;
  over: boolean;
  /** How it ended, when "Game over" is not enough. */
  result?: string;
  stats?(): (readonly [string, string | number])[];
  step(held: ReadonlySet<Key>, heldLeftSide: ReadonlySet<Key>): void;
  press?(key: Key): void;
  pointer?(x: number, y: number, phase: "down" | "move" | "up"): void;
  draw(ctx: CanvasRenderingContext2D, colours: Colours): void;
}

export interface HoldButton {
  key: Key;
  label: string;
  sign: string;
  /** Which thumb it is for. */
  side: "left" | "right";
}

export interface ArcadeConfig {
  width: number;
  height: number;
  create: (mode: Mode) => Sim;
  /** Show swipe control and on-screen arrows. */
  arrows?: boolean;
  /** On-screen buttons that are held down, for games steered with more than a drag. */
  buttons?: readonly HoldButton[];
  twoPlayers?: boolean;
  /** Set when the score is not a number worth keeping as a best. */
  noBest?: boolean;
}

const STEP_MS = 1000 / 60;
const MAX_STEPS_PER_FRAME = 5;
/** Ignore presses just after the end, so a held key does not skip the result. */
const RESTART_PAUSE_MS = 700;

const KEYS: Record<string, Key> = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", " ": "fire", Enter: "fire",
  a: "left", d: "right", w: "up", s: "down",
};
const keyOf = (event: { key: string }): Key | undefined => KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
const isLetter = (event: { key: string }) => /^[a-z]$/i.test(event.key);

function readColours(): Colours {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    ink: read("--ink"), paper: read("--paper"), card: read("--card"), line: read("--line"), muted: read("--muted-ink"),
    red: read("--chart-1") || read("--signal"), green: read("--chart-3"), amber: read("--chart-4"), blue: read("--chart-5"),
  };
}

type Phase = "ready" | "playing" | "paused" | "over";

export function Arcade({ slug, width, height, create, arrows, buttons, twoPlayers, noBest }: ArcadeConfig & { slug: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<Sim | null>(null);
  const held = useRef({ all: new Set<Key>(), left: new Set<Key>() });
  const endedAt = useRef(0);
  const [mode, setMode] = useState<Mode>("computer");
  const [phase, setPhase] = useState<Phase>("ready");
  const [view, setView] = useState<{ score: number; result?: string; stats: (readonly [string, string | number])[] }>({ score: 0, stats: [] });
  const [best, report] = useBest(slug);
  const { resolvedTheme } = useTheme();

  const show = useCallback((sim: Sim) => {
    const next = { score: sim.score, result: sim.result, stats: sim.stats?.() ?? [] };
    setView((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, []);

  const reset = (nextMode = mode, nextPhase: Phase = "ready") => {
    const sim = create(nextMode);
    simRef.current = sim;
    held.current = { all: new Set(), left: new Set() };
    setMode(nextMode);
    setPhase(nextPhase);
    show(sim);
  };

  const onFrame = useEffectEvent((steps: number) => {
    const sim = simRef.current;
    if (!sim) return;
    for (let i = 0; i < steps && phase === "playing" && !sim.over; i++) sim.step(held.current.all, held.current.left);
    if (phase !== "playing" || steps === 0) return;
    show(sim);
    if (!sim.over) return;
    endedAt.current = performance.now();
    setPhase("over");
    if (!noBest && sim.score > 0) report(sim.score);
  });

  // The drawing loop. It restarts on a theme change to read the new colours.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    simRef.current ??= create("computer");
    const colours = readColours();
    let scale = 1;
    let shown = 0;
    /** Draws exactly as many pixels as the screen shows, so a small board costs little on a phone. */
    const fit = () => {
      shown = canvas.clientWidth;
      scale = (Math.max(shown, 200) / width) * Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
    };
    let frame = 0;
    let last = performance.now();
    let spare = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      spare += now - last;
      last = now;
      const steps = Math.min(Math.floor(spare / STEP_MS), MAX_STEPS_PER_FRAME);
      spare = steps === MAX_STEPS_PER_FRAME ? 0 : spare - steps * STEP_MS;
      onFrame(steps);
      if (canvas.clientWidth !== shown) fit();
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = colours.card;
      ctx.fillRect(0, 0, width, height);
      simRef.current?.draw(ctx, colours);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [width, height, create, resolvedTheme]);

  /** Starts, resumes or restarts when the game is not running. True when it did. */
  const wake = (): boolean => {
    if (phase === "playing") return false;
    if (phase === "over") {
      if (performance.now() - endedAt.current > RESTART_PAUSE_MS) reset(mode, "playing");
      return true;
    }
    setPhase("playing");
    return true;
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (isForControl(event)) return;
    if (event.key.toLowerCase() === "p" || event.key === "Escape") {
      if (phase === "playing") setPhase("paused");
      else if (phase === "paused") setPhase("playing");
      return;
    }
    const key = keyOf(event);
    if (!key) return;
    event.preventDefault();
    if (event.repeat) return;
    held.current.all.add(key);
    if (isLetter(event)) held.current.left.add(key);
    const resumed = wake();
    // The press that resumes or starts still steers, but does not also fire.
    if (!resumed || (phase !== "over" && key !== "fire")) simRef.current?.press?.(key);
  });
  const onKeyUp = useEffectEvent((event: KeyboardEvent) => {
    const key = keyOf(event);
    if (!key) return;
    held.current.all.delete(key);
    held.current.left.delete(key);
  });
  const onHide = useEffectEvent(() => {
    held.current = { all: new Set(), left: new Set() };
    if (phase === "playing") setPhase("paused");
  });

  useEffect(() => {
    const down = (event: KeyboardEvent) => onKeyDown(event);
    const up = (event: KeyboardEvent) => onKeyUp(event);
    const hide = () => onHide();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", hide);
    };
  }, []);

  const steer = (dx: number, dy: number) => {
    if (phase === "over") return;
    wake();
    simRef.current?.press?.(dx < 0 ? "left" : dx > 0 ? "right" : dy < 0 ? "up" : "down");
  };
  const swipe = useSwipe(steer);

  const hold = (key: Key, down: boolean) => {
    if (!down) {
      held.current.all.delete(key);
      return;
    }
    held.current.all.add(key);
    if (!wake()) simRef.current?.press?.(key);
  };

  const point = (event: PointerEvent<HTMLCanvasElement>, kind: "down" | "move" | "up") => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    const y = ((event.clientY - rect.top) / rect.height) * height;
    simRef.current?.pointer?.(x, y, kind);
  };

  // Games only run in the browser, so the kind of pointer can be asked for while drawing.
  const how = window.matchMedia("(pointer: coarse)").matches ? "Tap" : "Space or click";
  const prompt = { ready: `${how} to start`, paused: `Paused. ${how} to carry on`, playing: "", over: `${how} to play again` }[phase];
  const status = phase === "over" ? (view.result ?? `Game over. You scored ${view.score}`) : phase === "playing" ? "Playing" : prompt;

  return (
    <GameLayout
      status={status}
      stats={noBest ? view.stats : [["Score", view.score], ["Best", Math.max(best ?? 0, view.score)], ...view.stats]}
      over={phase === "over"}
      onRestart={() => reset()}
      options={
        <>
          {(phase === "playing" || phase === "paused") && (
            <button type="button" className="chip" onClick={() => setPhase(phase === "playing" ? "paused" : "playing")}>
              {phase === "playing" ? "Pause" : "Resume"}
            </button>
          )}
          {twoPlayers && <ModeChoice value={mode} onChange={(next) => reset(next)} />}
        </>
      }
    >
      <div
        className="relative mx-auto overflow-hidden rounded-[var(--radius)] border border-border"
        style={{ aspectRatio: `${width} / ${height}`, maxWidth: `min(100%, calc(var(--board-room) * ${width / height}))` }}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Game board"
          className="block size-full touch-none"
          onPointerDown={(event) => {
            try {
              event.currentTarget.setPointerCapture(event.pointerId);
            } catch {
              // the pointer is already gone: play on without capture
            }
            if (arrows) swipe.onPointerDown(event);
            if (!wake()) point(event, "down");
          }}
          onPointerMove={(event) => {
            if (arrows) swipe.onPointerMove(event);
            if (phase === "playing") point(event, "move");
          }}
          onPointerUp={(event) => {
            if (arrows) swipe.onPointerUp();
            if (phase === "playing") point(event, "up");
          }}
          onPointerCancel={(event) => {
            if (arrows) swipe.onPointerCancel();
            if (phase === "playing") point(event, "up");
          }}
        />
        {phase !== "playing" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-background/55 p-4">
            <p className="rounded-[var(--radius)] bg-foreground px-4 py-2 text-center text-sm font-semibold text-background">{prompt}</p>
          </div>
        )}
      </div>
      {arrows && <ArrowPad onPress={steer} />}
      {buttons && (
        <div className="touch-pad hold-pad">
          {(["left", "right"] as const).map((side) => (
            <div key={side} className={`hold-pad__side hold-pad__side--${side}`}>
              {buttons
                .filter((button) => button.side === side)
                .map((button) => (
                  <button
                    key={button.key}
                    type="button"
                    aria-label={button.label}
                    className="hold-pad__button"
                    onPointerDown={(event) => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      hold(button.key, true);
                    }}
                    onPointerUp={() => hold(button.key, false)}
                    onPointerCancel={() => hold(button.key, false)}
                    onContextMenu={(event) => event.preventDefault()}
                  >
                    <span aria-hidden>{button.sign}</span>
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}
    </GameLayout>
  );
}

export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}
