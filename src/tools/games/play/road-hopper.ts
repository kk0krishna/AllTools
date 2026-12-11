/** Road Hopper, adapted from the CC0 "Basic Frogger" by Steven Lambert (see SOURCES in ../metadata.ts). */
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const GRID = 32;
const COLS = 13;
const WIDTH = COLS * GRID;
const BANK = 0;
const BEACH = 6;
const START = 12;
/** Bays are the open squares on the far bank. */
const BAY_EVERY = 3;
const BAYS = 5;

type Look = "log" | "lily" | "truck" | "car";

interface Lane {
  look: Look;
  /** Length of each thing, in squares. */
  size: number;
  /** Empty squares after each thing, repeated. */
  spacing: number[];
  speed: number;
}

const LANES: Record<number, Lane> = {
  1: { look: "log", size: 4, spacing: [2], speed: 0.5 },
  2: { look: "lily", size: 1, spacing: [0, 2, 0, 2, 0, 2, 0, 4], speed: -0.65 },
  3: { look: "log", size: 6, spacing: [3], speed: 1 },
  4: { look: "log", size: 3, spacing: [3], speed: 0.35 },
  5: { look: "lily", size: 1, spacing: [0, 0, 1], speed: -0.65 },
  7: { look: "truck", size: 2, spacing: [3, 8], speed: -0.7 },
  8: { look: "car", size: 1, spacing: [14], speed: 1.7 },
  9: { look: "car", size: 1, spacing: [3, 3, 7], speed: -0.6 },
  10: { look: "car", size: 1, spacing: [3, 3, 7], speed: 0.45 },
  11: { look: "car", size: 1, spacing: [4], speed: -0.4 },
};

class RoadHopper implements Sim {
  score = 0;
  over = false;
  private lives = 3;
  private level = 1;
  private time = 0;
  private x = 6 * GRID;
  private row = START;
  private furthest = START;
  private bays = new Set<number>();

  stats(): (readonly [string, number])[] {
    return [["Lives", this.lives], ["Level", this.level]];
  }

  private speedOf(lane: Lane) {
    return lane.speed * (1 + (this.level - 1) * 0.25);
  }

  /** Left edges of everything in a lane right now. The pattern repeats, so it can run for ever. */
  private things(lane: Lane): number[] {
    const length = lane.spacing.reduce((sum, gap) => sum + gap + lane.size, 0);
    const repeats = Math.ceil((COLS + lane.size) / length);
    const total = length * repeats * GRID;
    const offset = this.time * this.speedOf(lane);
    const out: number[] = [];
    let at = 0;
    for (let i = 0; i < lane.spacing.length * repeats; i++) {
      out.push(((((at * GRID + offset) % total) + total) % total) - lane.size * GRID);
      at += lane.size + lane.spacing[i % lane.spacing.length];
    }
    return out;
  }

  private restart() {
    this.x = 6 * GRID;
    this.row = START;
    this.furthest = START;
  }

  private lose() {
    this.lives--;
    this.over = this.lives === 0;
    if (!this.over) this.restart();
  }

  press(key: Key) {
    if (key === "left") this.x = Math.max(this.x - GRID, 0);
    if (key === "right") this.x = Math.min(this.x + GRID, WIDTH - GRID);
    if (key === "down") this.row = Math.min(this.row + 1, START);
    if (key !== "up") return;
    this.row--;
    if (this.row < this.furthest) {
      this.furthest = this.row;
      this.score += 10;
    }
    if (this.row === BANK) this.land();
  }

  private land() {
    const col = Math.round(this.x / GRID);
    if (col % BAY_EVERY !== 0 || this.bays.has(col)) return this.lose();
    this.bays.add(col);
    this.score += 50;
    if (this.bays.size === BAYS) {
      this.level++;
      this.score += 200;
      this.bays.clear();
    }
    this.restart();
  }

  step() {
    this.time++;
    const lane = LANES[this.row];
    if (!lane) return;
    const middle = this.x + GRID / 2;
    const width = lane.size * GRID;
    if (this.row > BEACH) {
      if (this.things(lane).some((x) => this.x + GRID - 6 > x && this.x + 6 < x + width)) this.lose();
      return;
    }
    if (!this.things(lane).some((x) => middle > x && middle < x + width)) return this.lose();
    this.x += this.speedOf(lane);
    if (this.x < -GRID / 2 || this.x > WIDTH - GRID / 2) this.lose();
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = c.blue;
    ctx.fillRect(0, 0, WIDTH, GRID * BEACH);
    ctx.fillStyle = c.green;
    for (const row of [BEACH, START]) ctx.fillRect(0, row * GRID, WIDTH, GRID);
    ctx.globalAlpha = 1;
    for (let col = 0; col < COLS; col++) if (col % BAY_EVERY !== 0) roundRect(ctx, col * GRID, 0, GRID, GRID - 3, 3, c.green);
    ctx.fillStyle = c.line;
    for (let row = BEACH + 2; row < START; row++) for (let x = 8; x < WIDTH; x += 32) ctx.fillRect(x, row * GRID - 1, 16, 2);

    const paint: Record<Look, string> = { log: c.muted, lily: c.green, truck: c.ink, car: c.red };
    for (const [row, lane] of Object.entries(LANES)) {
      const y = Number(row) * GRID;
      for (const x of this.things(lane)) {
        if (lane.look === "lily") circle(ctx, x + GRID / 2, y + GRID / 2, GRID / 2 - 2, paint.lily);
        else roundRect(ctx, x + 2, y + 5, lane.size * GRID - 4, GRID - 10, lane.look === "log" ? 11 : 5, lane.look === "car" && Number(row) % 2 ? c.amber : paint[lane.look]);
      }
    }
    for (const bay of this.bays) this.drawHopper(ctx, bay * GRID, 0, c);
    this.drawHopper(ctx, this.x, this.row * GRID, c);
  }

  private drawHopper(ctx: CanvasRenderingContext2D, x: number, y: number, c: Colours) {
    roundRect(ctx, x + 5, y + 6, GRID - 10, GRID - 10, 9, c.card);
    roundRect(ctx, x + 7, y + 8, GRID - 14, GRID - 14, 7, c.ink);
    circle(ctx, x + 11, y + 9, 4, c.ink);
    circle(ctx, x + 21, y + 9, 4, c.ink);
    circle(ctx, x + 11, y + 8, 1.6, c.card);
    circle(ctx, x + 21, y + 8, 1.6, c.card);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: (START + 1) * GRID, create: () => new RoadHopper(), arrows: true };
