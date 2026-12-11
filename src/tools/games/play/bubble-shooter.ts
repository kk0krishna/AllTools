/** Bubble Shooter, adapted from the CC0 "Basic Puzzle Bobble" by Steven Lambert (see SOURCES in ../metadata.ts). */
import { pick, randomInt } from "../logic/random";
import { circle, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const RADIUS = 18;
const COLS = 8;
const WIDTH = COLS * RADIUS * 2 + RADIUS;
/** Rows of touching circles sit closer together than their width. */
const ROW_H = RADIUS * Math.sqrt(3);
const MAX_ROWS = 11;
const LINE_Y = MAX_ROWS * ROW_H + 6;
const HEIGHT = Math.round(LINE_Y + 80);
const START_ROWS = 5;
const SHOTS_PER_ROW = 8;
const SPEED = 9;
const MAX_ANGLE = (75 * Math.PI) / 180;
const PAINTS = ["red", "green", "amber", "blue"] as const;

interface Row {
  /** Every other row starts half a bubble further right. */
  shifted: boolean;
  cells: (number | null)[];
}

const emptyRow = (shifted: boolean): Row => ({ shifted, cells: Array<number | null>(COLS).fill(null) });

class BubbleShooter implements Sim {
  score = 0;
  over = false;
  result?: string;
  private rows: Row[] = Array.from({ length: START_ROWS }, (_, row) => ({ shifted: row % 2 === 1, cells: Array.from({ length: COLS }, () => randomInt(PAINTS.length)) }));
  private angle = 0;
  private colour = randomInt(PAINTS.length);
  private next = randomInt(PAINTS.length);
  private shot: { x: number; y: number; dx: number; dy: number } | null = null;
  private shotsLeft = SHOTS_PER_ROW;
  private falling: { x: number; y: number; colour: number; dy: number }[] = [];

  stats(): (readonly [string, number])[] {
    return [["Shots to next row", this.shotsLeft]];
  }

  private centre(row: number, col: number) {
    return { x: RADIUS + col * RADIUS * 2 + (this.rows[row].shifted ? RADIUS : 0), y: RADIUS + row * ROW_H };
  }

  private neighbours(row: number, col: number): [number, number][] {
    const side = this.rows[row].shifted ? 1 : -1;
    return ([[row, col - 1], [row, col + 1], [row - 1, col], [row - 1, col + side], [row + 1, col], [row + 1, col + side]] as [number, number][]).filter(
      ([r, c]) => r >= 0 && r < this.rows.length && c >= 0 && c < COLS,
    );
  }

  /** Cells joined to the starting ones through cells that pass the test. */
  private connected(from: [number, number][], test: (colour: number) => boolean): Set<string> {
    const seen = new Set<string>();
    const queue = [...from];
    while (queue.length > 0) {
      const [row, col] = queue.pop()!;
      const colour = this.rows[row].cells[col];
      if (colour === null || !test(colour) || seen.has(`${row},${col}`)) continue;
      seen.add(`${row},${col}`);
      queue.push(...this.neighbours(row, col));
    }
    return seen;
  }

  press(key: Key) {
    if (key !== "fire" || this.shot) return;
    this.shot = { x: WIDTH / 2, y: HEIGHT - 34, dx: Math.sin(this.angle) * SPEED, dy: -Math.cos(this.angle) * SPEED };
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    const angle = Math.atan2(x - WIDTH / 2, Math.max(HEIGHT - 34 - y, 1));
    this.angle = Math.min(Math.max(angle, -MAX_ANGLE), MAX_ANGLE);
    if (phase === "up") this.press("fire");
  }

  step(held: ReadonlySet<Key>) {
    const turn = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
    this.angle = Math.min(Math.max(this.angle + turn * 0.03, -MAX_ANGLE), MAX_ANGLE);
    this.falling = this.falling.map((bubble) => ({ ...bubble, y: bubble.y + bubble.dy, dy: bubble.dy + 0.5 })).filter((bubble) => bubble.y < HEIGHT + RADIUS);
    const { shot } = this;
    if (!shot) return;
    shot.x += shot.dx;
    shot.y += shot.dy;
    if (shot.x < RADIUS || shot.x > WIDTH - RADIUS) {
      shot.x = shot.x < RADIUS ? RADIUS : WIDTH - RADIUS;
      shot.dx *= -1;
    }
    const touching = this.rows.some((row, r) =>
      row.cells.some((colour, c) => {
        if (colour === null) return false;
        const { x, y } = this.centre(r, c);
        return Math.hypot(x - shot.x, y - shot.y) < RADIUS * 1.75;
      }),
    );
    if (touching || shot.y <= RADIUS) this.settle(shot.x, shot.y);
  }

  /** Fixes the flying bubble in the nearest free place, then pops and drops. */
  private settle(x: number, y: number) {
    this.shot = null;
    this.rows.push(emptyRow(!this.rows.at(-1)?.shifted));
    const free = this.rows.flatMap((row, r) =>
      row.cells.flatMap((colour, c) => {
        if (colour !== null || (r > 0 && !this.neighbours(r, c).some(([nr, nc]) => this.rows[nr].cells[nc] !== null))) return [];
        const spot = this.centre(r, c);
        return [{ r, c, away: Math.hypot(spot.x - x, spot.y - y) }];
      }),
    );
    const { r, c } = free.reduce((near, spot) => (spot.away < near.away ? spot : near));
    const { colour } = this;
    this.rows[r].cells[c] = colour;
    const match = this.connected([[r, c]], (other) => other === colour);
    if (match.size >= 3) {
      this.remove(match, false);
      const held = this.connected(this.rows[0].cells.map((_, col) => [0, col]), () => true);
      const loose = this.rows.flatMap((row, at) => row.cells.flatMap((other, col) => (other !== null && !held.has(`${at},${col}`) ? [`${at},${col}`] : [])));
      this.score += match.size * 10 + loose.length * 20;
      this.remove(new Set(loose), true);
    }
    this.trim();
    if (--this.shotsLeft === 0) {
      this.shotsLeft = SHOTS_PER_ROW;
      const colours = this.coloursLeft();
      this.rows.unshift({ shifted: !this.rows[0]?.shifted, cells: Array.from({ length: COLS }, () => pick(colours)) });
    }
    if (this.rows.length === 0) {
      this.over = true;
      this.score += 500;
      this.result = `Board cleared! You scored ${this.score}`;
    } else if (this.rows.length > MAX_ROWS) {
      this.over = true;
    }
    this.colour = this.coloursLeft().includes(this.next) ? this.next : pick(this.coloursLeft());
    this.next = pick(this.coloursLeft());
  }

  private remove(cells: ReadonlySet<string>, fall: boolean) {
    for (const key of cells) {
      const [row, col] = key.split(",").map(Number);
      if (fall) this.falling.push({ ...this.centre(row, col), colour: this.rows[row].cells[col]!, dy: 1 });
      this.rows[row].cells[col] = null;
    }
  }

  private trim() {
    while (this.rows.length > 0 && this.rows.at(-1)!.cells.every((colour) => colour === null)) this.rows.pop();
  }

  /** Only deal colours still on the board, so the last bubbles can always be matched. */
  private coloursLeft(): number[] {
    const left = [...new Set(this.rows.flatMap((row) => row.cells))].filter((colour): colour is number => colour !== null);
    return left.length > 0 ? left : PAINTS.map((_, colour) => colour);
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    const bubble = (x: number, y: number, colour: number, radius = RADIUS - 1) => {
      circle(ctx, x, y, radius, c[PAINTS[colour]]);
      // A different mark on each colour, so they can be told apart without seeing colour.
      ctx.strokeStyle = c.card;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const s = radius * 0.35;
      if (colour === 0) ctx.arc(x, y, s, 0, Math.PI * 2);
      if (colour === 1) ctx.rect(x - s, y - s, s * 2, s * 2);
      if (colour === 2) {
        ctx.moveTo(x - s, y);
        ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s);
        ctx.lineTo(x, y + s);
      }
      if (colour === 3) {
        ctx.moveTo(x - s, y + s);
        ctx.lineTo(x, y - s);
        ctx.lineTo(x + s, y + s);
      }
      ctx.stroke();
    };
    ctx.strokeStyle = c.red;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, LINE_Y);
    ctx.lineTo(WIDTH, LINE_Y);
    ctx.stroke();
    const from = { x: WIDTH / 2, y: HEIGHT - 34 };
    ctx.strokeStyle = c.muted;
    ctx.setLineDash([2, 7]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(from.x + Math.sin(this.angle) * 150, from.y - Math.cos(this.angle) * 150);
    ctx.stroke();
    ctx.setLineDash([]);
    this.rows.forEach((row, r) =>
      row.cells.forEach((colour, col) => {
        if (colour === null) return;
        const { x, y } = this.centre(r, col);
        bubble(x, y, colour);
      }),
    );
    this.falling.forEach(({ x, y, colour }) => bubble(x, y, colour));
    const now = this.shot ?? from;
    bubble(now.x, now.y, this.colour);
    bubble(30, HEIGHT - 26, this.next, RADIUS * 0.6);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new BubbleShooter() };
