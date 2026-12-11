/** Air Hockey: two mallets, one puck. Each player keeps to their own half. */
import type { Mode } from "../kit";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 340;
const HEIGHT = 540;
const MALLET = 27;
const PUCK = 16;
const GOAL = 120;
const EDGE = 8;
const TARGET = 7;
const TOP_SPEED = 13;
const FRICTION = 0.994;
const KEY_SPEED = 6;
const COMPUTER_SPEED = 4.4;
const SERVE_STEPS = 50;

interface Disc {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

const still = (x: number, y: number): Disc => ({ x, y, dx: 0, dy: 0 });
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

class AirHockey implements Sim {
  score = 0;
  over = false;
  result?: string;
  private points = [0, 0];
  /** 0 is the bottom player, 1 the top. */
  private mallets = [still(WIDTH / 2, HEIGHT - 90), still(WIDTH / 2, 90)];
  private aims = [{ x: WIDTH / 2, y: HEIGHT - 90 }, { x: WIDTH / 2, y: 90 }];
  private puck = still(WIDTH / 2, HEIGHT / 2);
  private wait = SERVE_STEPS;

  private readonly mode: Mode;
  constructor(mode: Mode) {
    this.mode = mode;
  }

  stats(): (readonly [string, number])[] {
    return this.mode === "computer" ? [["You", this.points[0]], ["Computer", this.points[1]]] : [["Bottom", this.points[0]], ["Top", this.points[1]]];
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    if (phase === "up") return;
    const who = this.mode === "computer" || y > HEIGHT / 2 ? 0 : 1;
    this.aims[who] = { x, y };
  }

  step(held: ReadonlySet<Key>, letters: ReadonlySet<Key>) {
    const alone = this.mode === "computer";
    const steer = (who: number, keys: (key: Key) => boolean) => {
      const dx = (keys("right") ? 1 : 0) - (keys("left") ? 1 : 0);
      const dy = (keys("down") ? 1 : 0) - (keys("up") ? 1 : 0);
      if (dx || dy) this.aims[who] = { x: this.mallets[who].x + dx * KEY_SPEED, y: this.mallets[who].y + dy * KEY_SPEED };
    };
    steer(0, (key) => held.has(key) && (alone || !letters.has(key)));
    if (alone) this.think();
    else steer(1, (key) => letters.has(key));

    this.mallets = this.mallets.map((mallet, who) => {
      const [top, bottom] = who === 0 ? [HEIGHT / 2 + MALLET, HEIGHT - EDGE - MALLET] : [EDGE + MALLET, HEIGHT / 2 - MALLET];
      const reach = who === 1 && alone ? COMPUTER_SPEED : 26;
      const x = clamp(this.aims[who].x, EDGE + MALLET, WIDTH - EDGE - MALLET);
      const y = clamp(this.aims[who].y, top, bottom);
      const far = Math.hypot(x - mallet.x, y - mallet.y) || 1;
      const part = Math.min(reach / far, 1);
      const [dx, dy] = [(x - mallet.x) * part, (y - mallet.y) * part];
      return { x: mallet.x + dx, y: mallet.y + dy, dx, dy };
    });
    if (this.wait > 0) {
      this.wait--;
      return;
    }
    const { puck } = this;
    puck.x += puck.dx;
    puck.y += puck.dy;
    puck.dx *= FRICTION;
    puck.dy *= FRICTION;
    for (const mallet of this.mallets) this.strike(mallet);
    if (puck.x < EDGE + PUCK || puck.x > WIDTH - EDGE - PUCK) {
      puck.x = clamp(puck.x, EDGE + PUCK, WIDTH - EDGE - PUCK);
      puck.dx *= -0.92;
    }
    const inGoal = Math.abs(puck.x - WIDTH / 2) < GOAL / 2 - PUCK / 2;
    if (!inGoal && (puck.y < EDGE + PUCK || puck.y > HEIGHT - EDGE - PUCK)) {
      puck.y = clamp(puck.y, EDGE + PUCK, HEIGHT - EDGE - PUCK);
      puck.dy *= -0.92;
    }
    if (puck.y < -PUCK) this.goal(0);
    else if (puck.y > HEIGHT + PUCK) this.goal(1);
  }

  /** Pushes the puck out of a mallet and adds the mallet's own speed to the bounce. */
  private strike(mallet: Disc) {
    const { puck } = this;
    const dx = puck.x - mallet.x;
    const dy = puck.y - mallet.y;
    const far = Math.hypot(dx, dy) || 0.01;
    if (far >= MALLET + PUCK) return;
    const [nx, ny] = [dx / far, dy / far];
    puck.x = mallet.x + nx * (MALLET + PUCK);
    puck.y = mallet.y + ny * (MALLET + PUCK);
    const closing = (puck.dx - mallet.dx) * nx + (puck.dy - mallet.dy) * ny;
    if (closing < 0) {
      puck.dx -= closing * 1.85 * nx;
      puck.dy -= closing * 1.85 * ny;
    }
    const speed = Math.hypot(puck.dx, puck.dy);
    if (speed > TOP_SPEED) {
      puck.dx *= TOP_SPEED / speed;
      puck.dy *= TOP_SPEED / speed;
    }
  }

  /** The computer guards its goal and attacks a puck in its own half. */
  private think() {
    const { puck } = this;
    const mine = puck.y < HEIGHT / 2 + 10;
    const behind = puck.y < this.mallets[1].y;
    if (mine && !behind && puck.dy < 5) this.aims[1] = { x: puck.x + puck.dx * 3, y: puck.y - 6 };
    else this.aims[1] = { x: clamp(puck.x, WIDTH / 2 - GOAL / 2, WIDTH / 2 + GOAL / 2), y: behind ? EDGE + MALLET : 74 };
  }

  private goal(scorer: 0 | 1) {
    this.points[scorer]++;
    this.puck = still(WIDTH / 2, HEIGHT / 2 + (scorer === 0 ? -60 : 60));
    this.wait = SERVE_STEPS;
    if (this.points[scorer] < TARGET) return;
    this.over = true;
    const names = this.mode === "computer" ? ["You win!", "The computer wins."] : ["Bottom player wins!", "Top player wins!"];
    this.result = `${names[scorer]} ${this.points[0]}–${this.points[1]}`;
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT / 2);
    ctx.lineTo(WIDTH, HEIGHT / 2);
    ctx.moveTo(WIDTH / 2 + 46, HEIGHT / 2);
    ctx.arc(WIDTH / 2, HEIGHT / 2, 46, 0, Math.PI * 2);
    ctx.stroke();
    for (const y of [0, HEIGHT]) {
      ctx.beginPath();
      ctx.arc(WIDTH / 2, y, GOAL / 2 + 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = c.muted;
    ctx.fillRect(0, 0, EDGE - 2, HEIGHT);
    ctx.fillRect(WIDTH - EDGE + 2, 0, EDGE, HEIGHT);
    for (const y of [0, HEIGHT - EDGE + 2]) {
      ctx.fillRect(0, y, (WIDTH - GOAL) / 2, EDGE - 2);
      ctx.fillRect((WIDTH + GOAL) / 2, y, (WIDTH - GOAL) / 2, EDGE - 2);
    }
    ctx.font = "700 44px sans-serif";
    ctx.textAlign = "center";
    ctx.globalAlpha = 0.35;
    ctx.fillText(String(this.points[1]), WIDTH - 44, HEIGHT / 2 - 22);
    ctx.fillText(String(this.points[0]), WIDTH - 44, HEIGHT / 2 + 54);
    ctx.globalAlpha = 1;
    this.mallets.forEach((mallet, who) => {
      const paint = who === 0 ? c.red : c.blue;
      circle(ctx, mallet.x, mallet.y, MALLET, paint);
      circle(ctx, mallet.x, mallet.y, MALLET - 6, c.card);
      circle(ctx, mallet.x, mallet.y, MALLET - 14, paint);
    });
    circle(ctx, this.puck.x, this.puck.y, PUCK, c.ink);
    circle(ctx, this.puck.x, this.puck.y, PUCK - 5, c.amber);
    if (this.wait > 0 && !this.over) roundRect(ctx, WIDTH / 2 - 30, HEIGHT / 2 - 2, 60 * (this.wait / SERVE_STEPS), 4, 2, c.red);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: (mode) => new AirHockey(mode), twoPlayers: true, noBest: true };
