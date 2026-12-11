"use client";

/** Shared pieces every game uses: page layout, option chips, keyboard, swipe and best score. */
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GameProps {
  slug: string;
}

interface GameLayoutProps {
  /** Whose turn it is, or how the game ended. Read out by screen readers. */
  status: ReactNode;
  stats?: readonly (readonly [label: string, value: ReactNode])[];
  over?: boolean;
  onRestart: () => void;
  restartLabel?: string;
  /** Option chips and extra buttons. */
  options?: ReactNode;
  children: ReactNode;
}

/**
 * After a mouse or touch press, gives up focus on the button. Otherwise the next Space or Enter would press it
 * again instead of reaching the game. Boards keep focus, so arrow keys can carry on from the pressed square.
 */
function releaseButton(event: MouseEvent) {
  const focused = document.activeElement;
  if (event.detail > 0 && focused instanceof HTMLButtonElement && !focused.closest("[data-grid]")) focused.blur();
}

const BUZZ_MS = 8;

/** A light tap under the finger when a touch lands on something that can be pressed. Phones without it ignore this. */
function buzz(event: PointerEvent) {
  if (event.pointerType === "touch" && event.target instanceof Element && event.target.closest("button, [role=button]") && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(BUZZ_MS);
}

/** Board on the left, score and options on the right; stacked as score, board, options on a phone. */
export function GameLayout({ status, stats = [], over, onRestart, restartLabel = "Restart", options, children }: GameLayoutProps) {
  return (
    <div className="game-layout" onClick={releaseButton} onPointerDown={buzz}>
      <div className="game-info">
        <p role="status" className="game-status">
          {status}
        </p>
        {stats.length > 0 && (
          <dl className="game-stats">
            {stats.map(([label, value]) => (
              <div key={label}>
                <dt className="meta">{label}</dt>
                <dd className="font-heading text-2xl leading-tight font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div className="game-board">{children}</div>

      <div className="game-options">
        <button type="button" className="btn-flood" data-variant={over ? "solid" : undefined} onClick={onRestart}>
          {over ? "Play again" : restartLabel}
        </button>
        {options}
      </div>
    </div>
  );
}

interface ChoiceProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly (readonly [value: T, label: string])[];
  onChange: (value: T) => void;
}

export function Choice<T extends string | number>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <div role="group" aria-label={label}>
      <p className="meta mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map(([id, text]) => (
          <button key={id} type="button" className="chip" aria-pressed={id === value} onClick={() => onChange(id)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export type Mode = "computer" | "friend";

export function ModeChoice({ value, onChange }: { value: Mode; onChange: (mode: Mode) => void }) {
  return <Choice label="Players" value={value} onChange={onChange} options={[["computer", "1 player"], ["friend", "2 players"]]} />;
}

const storageKey = (slug: string) => `clinikkit-game-best:${slug}`;

/** Best score kept in this browser. Returns the best so far and a function to report a finished game. */
export function useBest(slug: string, better: "higher" | "lower" = "higher"): [number | null, (score: number) => void] {
  // Games only render in the browser, so reading storage on first render is safe.
  const [bests, setBests] = useState<Record<string, number | null>>({});
  let best = bests[slug];
  if (best === undefined) {
    try {
      const stored = localStorage.getItem(storageKey(slug));
      best = stored === null ? null : Number(stored);
    } catch {
      best = null; // storage blocked: play on without a saved best
    }
    if (Number.isNaN(best)) best = null;
  }
  const report = (score: number) => {
    if (best != null && (better === "higher" ? score <= best : score >= best)) return;
    setBests((all) => ({ ...all, [slug]: score }));
    try {
      localStorage.setItem(storageKey(slug), String(score));
    } catch {
      // storage blocked or full: the best still shows until the page closes
    }
  };
  return [best, report];
}

const ARROWS: Record<string, readonly [dx: number, dy: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Arrow keys and WASD as a direction, or undefined for any other key. */
export function directionOf(event: { key: string }): readonly [dx: number, dy: number] | undefined {
  const wasd: Record<string, string> = { a: "ArrowLeft", d: "ArrowRight", w: "ArrowUp", s: "ArrowDown" };
  return ARROWS[wasd[event.key.toLowerCase()] ?? event.key];
}

/** True when a key press belongs to a control or a browser shortcut and the game should leave it alone. */
export function isForControl(event: globalThis.KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return true;
  const target = event.target instanceof HTMLElement ? event.target : null;
  if (!target) return false;
  if (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  return (event.key === " " || event.key === "Enter") && target.closest("button, a, summary") !== null;
}

/** Page-wide key handler. Return true to say the key was used, which stops the page from scrolling. */
export function useGameKeys(onKey: (event: globalThis.KeyboardEvent) => boolean | void) {
  const handle = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (!isForControl(event) && onKey(event)) event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: globalThis.KeyboardEvent) => handle(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}

/**
 * Arrow-key movement inside a grid of buttons, with one Tab stop.
 * Put `data-grid` on the container and spread `cell(index)` on each button.
 */
export function useGridNav(cols: number, count: number, start = 0) {
  const [chosen, setActive] = useState(start);
  const active = Math.min(chosen, count - 1);
  const cell = (index: number) => ({
    "data-cell": index,
    tabIndex: index === active ? 0 : -1,
    onFocus: () => setActive(index),
    onKeyDown: (event: KeyboardEvent<Element>) => {
      const arrow = ARROWS[event.key];
      if (!arrow) return;
      event.preventDefault();
      const grid = event.currentTarget.closest("[data-grid]");
      let x = (index % cols) + arrow[0];
      let y = Math.floor(index / cols) + arrow[1];
      // Keep going past gaps: some boards have no cell at every position.
      while (x >= 0 && x < cols && y >= 0 && y * cols + x < count) {
        const next = grid?.querySelector<HTMLElement>(`[data-cell="${y * cols + x}"]`);
        if (next) return next.focus();
        x += arrow[0];
        y += arrow[1];
      }
    },
  });
  return { active, setActive, cell };
}

const SWIPE_PIXELS = 24;

/** Spread on an element with `touch-none` to turn a swipe into a direction. */
export function useSwipe(onSwipe: (dx: number, dy: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (event: PointerEvent) => {
      start.current = { x: event.clientX, y: event.clientY };
    },
    onPointerMove: (event: PointerEvent) => {
      if (!start.current) return;
      const dx = event.clientX - start.current.x;
      const dy = event.clientY - start.current.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PIXELS) return;
      start.current = null;
      if (Math.abs(dx) > Math.abs(dy)) onSwipe(Math.sign(dx), 0);
      else onSwipe(0, Math.sign(dy));
    },
    onPointerUp: () => {
      start.current = null;
    },
    onPointerCancel: () => {
      start.current = null;
    },
  };
}

const PAD = [
  ["Up", ArrowUp, 0, -1, "col-start-2"],
  ["Left", ArrowLeft, -1, 0, "col-start-1 row-start-2"],
  ["Down", ArrowDown, 0, 1, "col-start-2 row-start-2"],
  ["Right", ArrowRight, 1, 0, "col-start-3 row-start-2"],
] as const;

const REPEAT_AFTER_MS = 300;
const REPEAT_EVERY_MS = 140;

/** On-screen arrows for touch. Holding one down repeats it. */
export function ArrowPad({ onPress }: { onPress: (dx: number, dy: number) => void }) {
  const press = useEffectEvent(onPress);
  const [held, setHeld] = useState<readonly [dx: number, dy: number] | null>(null);
  useEffect(() => {
    if (!held) return;
    press(held[0], held[1]);
    let every: ReturnType<typeof setInterval>;
    const after = setTimeout(() => {
      every = setInterval(() => press(held[0], held[1]), REPEAT_EVERY_MS);
    }, REPEAT_AFTER_MS);
    return () => {
      clearTimeout(after);
      clearInterval(every);
    };
  }, [held]);

  return (
    <div className="touch-pad mx-auto mt-4 w-fit grid-cols-3 gap-2">
      {PAD.map(([label, Icon, dx, dy, place]) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          className={cn("icon-button size-16! touch-none bg-card active:bg-foreground active:text-background", place)}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            setHeld([dx, dy]);
          }}
          onPointerUp={() => setHeld(null)}
          onPointerCancel={() => setHeld(null)}
          onContextMenu={(event) => event.preventDefault()}
          // Pointer presses already acted on pointerdown; detail is 0 only for keyboard and assistive clicks.
          onClick={(event) => {
            if (event.detail === 0) onPress(dx, dy);
          }}
        >
          <Icon aria-hidden className="size-6" />
        </button>
      ))}
    </div>
  );
}

/** Runs `onTick` every `ms` milliseconds while `running`. */
export function useTicker(running: boolean, ms: number, onTick: () => void) {
  const tick = useEffectEvent(onTick);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => tick(), ms);
    return () => clearInterval(id);
  }, [running, ms]);
}

/** Runs `then` once, `ms` after `key` becomes a new value other than null. Used for the computer's move. */
export function useDelayed(key: string | number | null, ms: number, then: () => void) {
  const run = useEffectEvent(then);
  useEffect(() => {
    if (key === null) return;
    const id = setTimeout(() => run(), ms);
    return () => clearTimeout(id);
  }, [key, ms]);
}

export function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
