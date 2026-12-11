/** Mini Golf: nine holes with walls, sand, water, slopes and moving blocks. */
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 360;
const HEIGHT = 540;
const EDGE = 14;
const BALL = 7;
const CUP = 12;
const FRICTION = 0.985;
const SAND_FRICTION = 0.93;
const STOPPED = 0.07;
const TOP_POWER = 12;
const PULL = 130;
const SUB_STEPS = 4;
/** Faster than this and the ball jumps the cup. */
const CUP_SPEED = 6.5;
const MOST_STROKES = 10;

type Box = readonly [x: number, y: number, w: number, h: number];

interface Hole {
  par: number;
  tee: readonly [number, number];
  cup: readonly [number, number];
  walls?: readonly Box[];
  sand?: readonly Box[];
  water?: readonly Box[];
  /** Ground that pushes the ball. */
  slopes?: readonly { box: Box; dx: number; dy: number }[];
  /** Blocks that slide to and fro along x or y by `far`. */
  movers?: readonly { box: Box; along: "x" | "y"; far: number; speed: number }[];
}

const HOLES: readonly Hole[] = [
  { par: 2, tee: [180, 470], cup: [180, 90] },
  { par: 2, tee: [80, 470], cup: [280, 90], walls: [[14, 260, 210, 18]] },
  { par: 3, tee: [180, 480], cup: [180, 80], walls: [[110, 170, 140, 18], [14, 330, 120, 18], [226, 330, 120, 18]], sand: [[120, 200, 120, 50]] },
  { par: 3, tee: [70, 480], cup: [290, 80], water: [[120, 200, 226, 90]], walls: [[100, 380, 18, 146]] },
  { par: 3, tee: [180, 490], cup: [180, 70], movers: [{ box: [130, 270, 100, 18], along: "x", far: 100, speed: 0.028 }], sand: [[14, 130, 110, 60], [236, 130, 110, 60]] },
  { par: 3, tee: [60, 490], cup: [60, 80], walls: [[14, 270, 240, 18]], slopes: [{ box: [254, 180, 92, 200], dx: 0, dy: 0.06 }] },
  { par: 4, tee: [180, 490], cup: [180, 270], walls: [[90, 190, 180, 16], [90, 190, 16, 150], [254, 190, 16, 150], [90, 330, 60, 16], [210, 330, 60, 16]], movers: [{ box: [150, 420, 60, 16], along: "x", far: 90, speed: 0.035 }] },
  { par: 4, tee: [60, 490], cup: [300, 490], walls: [[170, 120, 20, 406]], water: [[14, 230, 60, 90]], sand: [[200, 200, 146, 60]], slopes: [{ box: [190, 320, 156, 90], dx: 0.03, dy: 0 }] },
  { par: 4, tee: [180, 500], cup: [180, 60], water: [[14, 240, 110, 70], [236, 240, 110, 70]], walls: [[100, 130, 160, 16]], movers: [{ box: [124, 265, 50, 18], along: "x", far: 31, speed: 0.04 }, { box: [40, 130, 16, 60], along: "y", far: 30, speed: 0.03 }], sand: [[120, 340, 120, 40]] },
];

const inside = ([x, y, w, h]: Box, px: number, py: number) => px > x && px < x + w && py > y && py < y + h;

class MiniGolf implements Sim {
  score = 0;
  over = false;
  result?: string;
  private hole = 0;
  private strokes = 0;
  private total = 0;
  private parSoFar = 0;
  private time = 0;
  private ball = { x: 0, y: 0, dx: 0, dy: 0 };
  private from = { x: 0, y: 0 };
  private angle = -Math.PI / 2;
  private power = 0.4;
  private drag: { x: number; y: number } | null = null;
  private note = { text: "", steps: 0 };

  constructor() {
    this.tee();
  }

  private get plan() {
    return HOLES[this.hole];
  }

  private tee() {
    const [x, y] = this.plan.tee;
    this.ball = { x, y, dx: 0, dy: 0 };
    this.from = { x, y };
    this.strokes = 0;
    this.angle = Math.atan2(this.plan.cup[1] - y, this.plan.cup[0] - x);
  }

  stats(): (readonly [string, string | number])[] {
    const diff = this.total - this.parSoFar;
    return [["Hole", `${this.hole + 1} of 9`], ["Strokes", this.strokes], ["Par", this.plan.par], ["Total", diff === 0 ? "even" : diff > 0 ? `+${diff}` : diff]];
  }

  private get rolling() {
    return this.ball.dx !== 0 || this.ball.dy !== 0;
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    if (this.rolling) return;
    if (phase === "down") this.drag = { x, y };
    if (!this.drag) return;
    const [dx, dy] = [this.drag.x - x, this.drag.y - y];
    const far = Math.hypot(dx, dy);
    if (far > 5) {
      this.angle = Math.atan2(dy, dx);
      this.power = Math.min(far / PULL, 1);
    }
    if (phase !== "up") return;
    this.drag = null;
    if (far > 10) this.press("fire");
  }

  press(key: Key) {
    if (key !== "fire" || this.rolling) return;
    this.from = { x: this.ball.x, y: this.ball.y };
    this.ball.dx = Math.cos(this.angle) * this.power * TOP_POWER;
    this.ball.dy = Math.sin(this.angle) * this.power * TOP_POWER;
    this.strokes++;
  }

  private movers(): Box[] {
    return (this.plan.movers ?? []).map(({ box: [x, y, w, h], along, far, speed }) => {
      const shift = Math.sin(this.time * speed) * far;
      return along === "x" ? [x + shift, y, w, h] : [x, y + shift, w, h];
    });
  }

  step(held: ReadonlySet<Key>) {
    this.time++;
    this.note.steps = Math.max(this.note.steps - 1, 0);
    const { ball } = this;
    if (!this.rolling) {
      this.angle += ((held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0)) * 0.02;
      this.power = Math.min(Math.max(this.power + ((held.has("up") ? 1 : 0) - (held.has("down") ? 1 : 0)) * 0.012, 0.06), 1);
    }
    const solid = [...(this.plan.walls ?? []), ...this.movers()];
    for (let i = 0; i < SUB_STEPS; i++) {
      ball.x += ball.dx / SUB_STEPS;
      ball.y += ball.dy / SUB_STEPS;
      if (ball.x < EDGE + BALL || ball.x > WIDTH - EDGE - BALL) {
        ball.x = ball.x < WIDTH / 2 ? EDGE + BALL : WIDTH - EDGE - BALL;
        ball.dx *= -0.8;
      }
      if (ball.y < EDGE + BALL || ball.y > HEIGHT - EDGE - BALL) {
        ball.y = ball.y < HEIGHT / 2 ? EDGE + BALL : HEIGHT - EDGE - BALL;
        ball.dy *= -0.8;
      }
      for (const box of solid) this.bounce(box);
      const away = Math.hypot(ball.x - this.plan.cup[0], ball.y - this.plan.cup[1]);
      if (away < CUP && Math.hypot(ball.dx, ball.dy) < CUP_SPEED) return this.sink(false);
    }
    if (!this.rolling) return;
    if (this.plan.water?.some((box) => inside(box, ball.x, ball.y))) {
      this.ball = { ...this.from, dx: 0, dy: 0 };
      this.strokes++;
      this.note = { text: "Splash! One extra stroke", steps: 100 };
      return this.checkLimit();
    }
    const slope = this.plan.slopes?.find(({ box }) => inside(box, ball.x, ball.y));
    if (slope) {
      ball.dx += slope.dx;
      ball.dy += slope.dy;
    }
    const drag = this.plan.sand?.some((box) => inside(box, ball.x, ball.y)) ? SAND_FRICTION : FRICTION;
    ball.dx *= drag;
    ball.dy *= drag;
    if (!slope && Math.hypot(ball.dx, ball.dy) < STOPPED) {
      ball.dx = ball.dy = 0;
      this.checkLimit();
    }
  }

  private bounce([x, y, w, h]: Box) {
    const { ball } = this;
    const nearX = Math.min(Math.max(ball.x, x), x + w);
    const nearY = Math.min(Math.max(ball.y, y), y + h);
    const [dx, dy] = [ball.x - nearX, ball.y - nearY];
    const far = Math.hypot(dx, dy);
    if (far >= BALL) return;
    if (far === 0) {
      // A moving block ran right over the ball: push it out of the nearest side.
      ball.y = ball.y < y + h / 2 ? y - BALL : y + h + BALL;
      ball.dy *= -0.8;
      return;
    }
    const [nx, ny] = [dx / far, dy / far];
    ball.x = nearX + nx * BALL;
    ball.y = nearY + ny * BALL;
    const closing = ball.dx * nx + ball.dy * ny;
    if (closing >= 0) return;
    ball.dx -= 1.8 * closing * nx;
    ball.dy -= 1.8 * closing * ny;
  }

  private checkLimit() {
    if (this.strokes >= MOST_STROKES) this.sink(true);
  }

  private sink(gaveUp: boolean) {
    const diff = this.strokes - this.plan.par;
    const word = gaveUp ? "Ten strokes: on to the next" : this.strokes === 1 ? "Hole in one!" : diff <= -2 ? "Eagle!" : diff === -1 ? "Birdie!" : diff === 0 ? "Par" : diff === 1 ? "Bogey" : `${diff} over par`;
    this.note = { text: word, steps: 110 };
    this.total += this.strokes;
    this.parSoFar += this.plan.par;
    this.score += Math.max(120 - diff * 30 - 20, 10);
    if (this.hole === HOLES.length - 1) {
      this.over = true;
      const final = this.total - this.parSoFar;
      this.result = `Round finished in ${this.total} strokes, ${final === 0 ? "level par" : final > 0 ? `${final} over par` : `${-final} under par`}`;
      return;
    }
    this.hole++;
    this.tee();
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.fillStyle = "#6b4a2b";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    roundRect(ctx, EDGE, EDGE, WIDTH - EDGE * 2, HEIGHT - EDGE * 2, 4, "#3f9462");
    ctx.fillStyle = "#48a06c";
    for (let y = EDGE; y < HEIGHT - EDGE; y += 52) ctx.fillRect(EDGE, y, WIDTH - EDGE * 2, Math.min(26, HEIGHT - EDGE - y));
    for (const [x, y, w, h] of this.plan.sand ?? []) roundRect(ctx, x, y, w, h, 14, "#e2cf9b");
    for (const [x, y, w, h] of this.plan.water ?? []) {
      roundRect(ctx, x, y, w, h, 12, "#3f78c4");
      ctx.strokeStyle = "rgb(255 255 255 / 0.4)";
      ctx.lineWidth = 2;
      for (let row = y + 16; row < y + h - 6; row += 20) {
        ctx.beginPath();
        for (let at = x + 10; at <= x + w - 10; at += 4) ctx.lineTo(at, row + Math.sin(at / 9 + this.time / 22) * 2.5);
        ctx.stroke();
      }
    }
    for (const { box: [x, y, w, h], dx, dy } of this.plan.slopes ?? []) {
      roundRect(ctx, x, y, w, h, 4, "rgb(0 40 20 / 0.22)");
      ctx.fillStyle = "rgb(255 255 255 / 0.4)";
      const angle = Math.atan2(dy, dx);
      for (let py = y + 20; py < y + h; py += 34) {
        for (let px = x + 20; px < x + w; px += 34) {
          ctx.beginPath();
          for (const turn of [0, 2.4, -2.4]) ctx.lineTo(px + Math.cos(angle + turn) * 7, py + Math.sin(angle + turn) * 7);
          ctx.fill();
        }
      }
    }
    const [cupX, cupY] = this.plan.cup;
    circle(ctx, cupX, cupY, CUP, "#111614");
    for (const [x, y, w, h] of this.plan.walls ?? []) roundRect(ctx, x, y, w, h, 3, "#6b4a2b");
    for (const [x, y, w, h] of this.movers()) roundRect(ctx, x, y, w, h, 5, c.red);
    const { ball } = this;
    if (!this.rolling && !this.over) {
      const [ux, uy] = [Math.cos(this.angle), Math.sin(this.angle)];
      const long = 26 + this.power * 110;
      ctx.strokeStyle = this.power > 0.75 ? c.red : "#ffffff";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.setLineDash([1, 8]);
      ctx.beginPath();
      ctx.moveTo(ball.x + ux * 14, ball.y + uy * 14);
      ctx.lineTo(ball.x + ux * long, ball.y + uy * long);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    circle(ctx, ball.x + 1.5, ball.y + 2.5, BALL, "rgb(0 0 0 / 0.3)");
    circle(ctx, ball.x, ball.y, BALL, "#ffffff");
    ctx.strokeStyle = "#f3f4f1";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cupX, cupY);
    ctx.lineTo(cupX, cupY - 44);
    ctx.stroke();
    ctx.fillStyle = c.red;
    ctx.beginPath();
    for (const [dx, dy] of [[0, -44], [22, -36], [0, -28]]) ctx.lineTo(cupX + dx, cupY + dy);
    ctx.fill();
    if (this.note.steps === 0) return;
    ctx.font = "700 20px sans-serif";
    ctx.textAlign = "center";
    const wide = ctx.measureText(this.note.text).width + 28;
    roundRect(ctx, WIDTH / 2 - wide / 2, HEIGHT / 2 - 20, wide, 36, 8, "rgb(0 0 0 / 0.7)");
    ctx.fillStyle = "#ffffff";
    ctx.fillText(this.note.text, WIDTH / 2, HEIGHT / 2 + 5);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new MiniGolf() };
