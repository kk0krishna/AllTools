/** Pool: eight-ball for two, or clear the table alone in as few shots as you can. */
import type { Mode } from "../kit";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 680;
const HEIGHT = 372;
const CUSHION = 26;
const BALL = 10;
const POCKET = 18;
const FRICTION = 0.988;
const STOPPED = 0.06;
const SUB_STEPS = 4;
const TOP_POWER = 15;
const PULL = 150;
const CUE_SPOT = { x: CUSHION + (WIDTH - CUSHION * 2) * 0.25, y: HEIGHT / 2 };
const POCKETS = [CUSHION - 4, WIDTH / 2, WIDTH - CUSHION + 4].flatMap((x) => [CUSHION - 4, HEIGHT - CUSHION + 4].map((y) => ({ x, y: x === WIDTH / 2 ? (y < HEIGHT / 2 ? y - 5 : y + 5) : y })));
const PAINTS = ["#fbf8ef", "#e3b01f", "#2b50a8", "#c4161c", "#5b3b8c", "#d9772b", "#1f7a4d", "#7d1f2b", "#111614"];

interface Ball {
  /** 0 is the cue ball, 8 the black, 1-7 solid, 9-15 striped. */
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

type Group = "solids" | "stripes";
const groupOf = (id: number): Group | null => (id === 0 || id === 8 ? null : id < 8 ? "solids" : "stripes");

function rack(): Ball[] {
  // The black sits in the middle and the two back corners hold one of each group.
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 6, 13, 7, 14, 15];
  const balls: Ball[] = [{ id: 0, ...CUE_SPOT, dx: 0, dy: 0 }];
  let at = 0;
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i <= row; i++) {
      balls.push({ id: order[at++], x: WIDTH * 0.68 + row * BALL * 1.76, y: HEIGHT / 2 + (i - row / 2) * (BALL * 2 + 0.6), dx: 0, dy: 0 });
    }
  }
  return balls;
}

class Pool implements Sim {
  score = 0;
  over = false;
  result?: string;
  private balls = rack();
  private turn: 0 | 1 = 0;
  private groups: [Group | null, Group | null] = [null, null];
  private shots = 0;
  private moving = false;
  private sunk: number[] = [];
  private firstHit: number | null = null;
  private angle = 0;
  private power = 0.5;
  private drag: { x: number; y: number } | null = null;
  private note = "Break!";

  private readonly mode: Mode;
  constructor(mode: Mode) {
    this.mode = mode;
  }

  stats(): (readonly [string, string | number])[] {
    if (this.mode === "computer") return [["Shots", this.shots], ["Balls left", this.balls.filter((ball) => ball.id !== 0).length]];
    return [["Playing", `Player ${this.turn + 1}`], ["Group", this.groups[this.turn] ?? "open"]];
  }

  private get cue() {
    return this.balls.find((ball) => ball.id === 0)!;
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    if (this.moving) return;
    if (phase === "down") this.drag = { x, y };
    if (!this.drag) return;
    const [dx, dy] = [this.drag.x - x, this.drag.y - y];
    const far = Math.hypot(dx, dy);
    // Pull back from anywhere on the table: the cue aims the other way, and further is harder.
    if (far > 6) {
      this.angle = Math.atan2(dy, dx);
      this.power = Math.min(far / PULL, 1);
    } else if (phase === "down") this.angle = Math.atan2(y - this.cue.y, x - this.cue.x);
    if (phase !== "up") return;
    this.drag = null;
    if (far > 12) this.press("fire");
  }

  press(key: Key) {
    if (key !== "fire" || this.moving) return;
    this.cue.dx = Math.cos(this.angle) * this.power * TOP_POWER;
    this.cue.dy = Math.sin(this.angle) * this.power * TOP_POWER;
    this.moving = true;
    this.sunk = [];
    this.firstHit = null;
    this.shots++;
  }

  step(held: ReadonlySet<Key>) {
    if (!this.moving) {
      this.angle += ((held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0)) * 0.012;
      this.power = Math.min(Math.max(this.power + ((held.has("up") ? 1 : 0) - (held.has("down") ? 1 : 0)) * 0.012, 0.06), 1);
      return;
    }
    for (let i = 0; i < SUB_STEPS; i++) this.roll();
    for (const ball of this.balls) {
      ball.dx *= FRICTION;
      ball.dy *= FRICTION;
      if (Math.hypot(ball.dx, ball.dy) < STOPPED) ball.dx = ball.dy = 0;
    }
    if (this.balls.every((ball) => ball.dx === 0 && ball.dy === 0)) {
      this.moving = false;
      this.settle();
    }
  }

  private roll() {
    for (const ball of this.balls) {
      ball.x += ball.dx / SUB_STEPS;
      ball.y += ball.dy / SUB_STEPS;
    }
    this.balls = this.balls.filter((ball) => {
      if (!POCKETS.some((pocket) => Math.hypot(pocket.x - ball.x, pocket.y - ball.y) < POCKET)) return true;
      this.sunk.push(ball.id);
      return false;
    });
    for (const ball of this.balls) {
      const nearPocket = POCKETS.some((pocket) => Math.hypot(pocket.x - ball.x, pocket.y - ball.y) < POCKET + 7);
      if (nearPocket) continue;
      for (const [at, way, end] of [["x", "dx", WIDTH], ["y", "dy", HEIGHT]] as const) {
        if (ball[at] < CUSHION + BALL || ball[at] > end - CUSHION - BALL) {
          ball[at] = ball[at] < end / 2 ? CUSHION + BALL : end - CUSHION - BALL;
          ball[way] *= -0.82;
        }
      }
    }
    for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) this.collide(this.balls[i], this.balls[j]);
  }

  /** Equal balls swap the part of their speed that points along the line between them. */
  private collide(a: Ball, b: Ball) {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const far = Math.hypot(dx, dy);
    if (far >= BALL * 2 || far === 0) return;
    const [nx, ny] = [dx / far, dy / far];
    const overlap = (BALL * 2 - far) / 2;
    a.x -= nx * overlap;
    a.y -= ny * overlap;
    b.x += nx * overlap;
    b.y += ny * overlap;
    const closing = (a.dx - b.dx) * nx + (a.dy - b.dy) * ny;
    if (closing <= 0) return;
    if (a.id === 0) this.firstHit ??= b.id;
    const push = closing * 0.97;
    a.dx -= push * nx;
    a.dy -= push * ny;
    b.dx += push * nx;
    b.dy += push * ny;
  }

  private settle() {
    const scratch = this.sunk.includes(0);
    if (scratch) this.placeCue();
    const potted = this.sunk.filter((id) => id !== 0);
    if (this.mode === "computer") {
      this.note = scratch ? "The cue ball went in" : potted.length > 0 ? "Good shot" : "";
      if (this.balls.length > 1) return;
      this.score = Math.max(1000 - this.shots * 20, 50);
      this.over = true;
      this.result = `Table cleared in ${this.shots} shots. You win!`;
      return;
    }
    const mine = this.groups[this.turn];
    const left = this.balls.some((ball) => groupOf(ball.id) === mine) || potted.some((id) => groupOf(id) === mine);
    if (this.sunk.includes(8)) {
      const fair = mine !== null && !left && !scratch;
      const winner = fair ? this.turn : 1 - this.turn;
      this.over = true;
      this.result = fair ? `Player ${winner + 1} pots the black and wins!` : `The black went in too soon. Player ${winner + 1} wins!`;
      return;
    }
    const struck = this.firstHit === null ? null : groupOf(this.firstHit);
    const wrongBall = this.firstHit === null || (mine !== null && struck !== mine && !(this.firstHit === 8 && !left));
    if (!mine && potted.length > 0 && !scratch) {
      const taken = groupOf(potted[0])!;
      this.groups[this.turn] = taken;
      this.groups[1 - this.turn] = taken === "solids" ? "stripes" : "solids";
    }
    const again = !scratch && !wrongBall && potted.some((id) => groupOf(id) === this.groups[this.turn]);
    this.note = scratch ? "Foul: the cue ball went in" : wrongBall ? (this.firstHit === null ? "Foul: no ball was hit" : "Foul: wrong ball first") : again ? "Again!" : "";
    if (!again) this.turn = this.turn === 0 ? 1 : 0;
  }

  private placeCue() {
    const cue: Ball = { id: 0, ...CUE_SPOT, dx: 0, dy: 0 };
    while (this.balls.some((ball) => Math.hypot(ball.x - cue.x, ball.y - cue.y) < BALL * 2)) cue.x -= 4;
    this.balls.unshift(cue);
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    roundRect(ctx, 0, 0, WIDTH, HEIGHT, 14, "#6b4a2b");
    roundRect(ctx, CUSHION - 8, CUSHION - 8, WIDTH - CUSHION * 2 + 16, HEIGHT - CUSHION * 2 + 16, 6, "#1d5c40");
    ctx.fillStyle = "#2a7a56";
    ctx.fillRect(CUSHION, CUSHION, WIDTH - CUSHION * 2, HEIGHT - CUSHION * 2);
    ctx.strokeStyle = "rgb(255 255 255 / 0.18)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(CUE_SPOT.x, CUSHION);
    ctx.lineTo(CUE_SPOT.x, HEIGHT - CUSHION);
    ctx.stroke();
    for (const pocket of POCKETS) circle(ctx, pocket.x, pocket.y, POCKET, "#0b0e0d");
    for (const ball of this.balls) {
      circle(ctx, ball.x + 2, ball.y + 3, BALL, "rgb(0 0 0 / 0.25)");
      const stripe = ball.id > 8;
      circle(ctx, ball.x, ball.y, BALL, stripe ? PAINTS[0] : PAINTS[ball.id]);
      if (stripe) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, BALL, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = PAINTS[ball.id - 8];
        ctx.fillRect(ball.x - BALL, ball.y - BALL * 0.55, BALL * 2, BALL * 1.1);
        ctx.restore();
      }
      if (ball.id === 0) continue;
      circle(ctx, ball.x, ball.y, BALL * 0.5, "#ffffff");
      ctx.fillStyle = "#111614";
      ctx.font = "700 7px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(ball.id), ball.x, ball.y + 2.6);
    }
    if (this.note) {
      ctx.fillStyle = "rgb(255 255 255 / 0.75)";
      ctx.font = "600 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(this.note, WIDTH / 2, HEIGHT - 8);
    }
    if (!this.moving && !this.over) this.drawAim(ctx, c);
  }

  /** The aim line to the first ball or cushion, the way the struck ball will go, and the cue. */
  private drawAim(ctx: CanvasRenderingContext2D, c: Colours) {
    const { cue } = this;
    const [ux, uy] = [Math.cos(this.angle), Math.sin(this.angle)];
    let reach = Infinity;
    let target: Ball | null = null;
    for (const ball of this.balls) {
      if (ball.id === 0) continue;
      const along = (ball.x - cue.x) * ux + (ball.y - cue.y) * uy;
      const aside = Math.abs((ball.x - cue.x) * uy - (ball.y - cue.y) * ux);
      if (along <= 0 || aside >= BALL * 2) continue;
      const hit = along - Math.sqrt((BALL * 2) ** 2 - aside ** 2);
      if (hit < reach) [reach, target] = [hit, ball];
    }
    const walls = [ux > 0 ? (WIDTH - CUSHION - BALL - cue.x) / ux : (CUSHION + BALL - cue.x) / ux, uy > 0 ? (HEIGHT - CUSHION - BALL - cue.y) / uy : (CUSHION + BALL - cue.y) / uy].filter((far) => far > 0);
    const end = Math.min(reach, ...walls);
    const [ex, ey] = [cue.x + ux * end, cue.y + uy * end];
    ctx.strokeStyle = "rgb(255 255 255 / 0.7)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(cue.x, cue.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(ex, ey, BALL, 0, Math.PI * 2);
    if (target && end === reach) {
      const far = Math.hypot(target.x - ex, target.y - ey);
      ctx.moveTo(target.x, target.y);
      ctx.lineTo(target.x + ((target.x - ex) / far) * 44, target.y + ((target.y - ey) / far) * 44);
    }
    ctx.stroke();
    const back = BALL + 6 + this.power * 60;
    ctx.lineCap = "round";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#e2c48d";
    ctx.beginPath();
    ctx.moveTo(cue.x - ux * back, cue.y - uy * back);
    ctx.lineTo(cue.x - ux * (back + 170), cue.y - uy * (back + 170));
    ctx.stroke();
    roundRect(ctx, 6, HEIGHT / 2 - 70, 8, 140, 4, "rgb(0 0 0 / 0.35)");
    roundRect(ctx, 6, HEIGHT / 2 + 70 - 140 * this.power, 8, 140 * this.power, 4, this.power > 0.75 ? c.red : c.amber);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: (mode) => new Pool(mode), twoPlayers: true };
