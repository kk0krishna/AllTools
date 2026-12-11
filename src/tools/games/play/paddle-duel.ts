/** Paddle Duel, adapted from the CC0 "Basic Pong" by Steven Lambert (see SOURCES in ../metadata.ts). */
import type { Mode } from "../kit";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 600;
const HEIGHT = 400;
const PADDLE_W = 12;
const PADDLE_H = 76;
const MARGIN = 20;
const RADIUS = 7;
const PADDLE_SPEED = 6;
const COMPUTER_SPEED = 3.7;
const START_SPEED = 5;
const TOP_SPEED = 10;
const TARGET = 7;
const SERVE_STEPS = 45;

const clamp = (y: number) => Math.min(Math.max(y, 0), HEIGHT - PADDLE_H);

class PaddleDuel implements Sim {
  score = 0;
  over = false;
  result?: string;
  private points = [0, 0];
  private left = HEIGHT / 2 - PADDLE_H / 2;
  private right = HEIGHT / 2 - PADDLE_H / 2;
  private ball = { x: WIDTH / 2, y: HEIGHT / 2, dx: START_SPEED, dy: 2 };
  private speed = START_SPEED;
  private wait = SERVE_STEPS;

  private readonly mode: Mode;
  constructor(mode: Mode) {
    this.mode = mode;
  }

  stats(): (readonly [string, number])[] {
    const names = this.mode === "computer" ? ["You", "Computer"] : ["Left", "Right"];
    return [[names[0], this.points[0]], [names[1], this.points[1]]];
  }

  pointer(x: number, y: number) {
    if (this.mode === "computer" || x < WIDTH / 2) this.left = clamp(y - PADDLE_H / 2);
    else this.right = clamp(y - PADDLE_H / 2);
  }

  step(held: ReadonlySet<Key>, letters: ReadonlySet<Key>) {
    const move = (keys: (key: Key) => boolean) => (keys("down") ? PADDLE_SPEED : 0) - (keys("up") ? PADDLE_SPEED : 0);
    const alone = this.mode === "computer";
    this.left = clamp(this.left + move((key) => (alone ? held : letters).has(key)));
    if (alone) {
      // The computer only chases a ball that is coming its way.
      const aim = this.ball.dx > 0 ? this.ball.y : HEIGHT / 2;
      const gap = aim - (this.right + PADDLE_H / 2);
      this.right = clamp(this.right + Math.sign(gap) * Math.min(Math.abs(gap), COMPUTER_SPEED));
    } else {
      this.right = clamp(this.right + move((key) => held.has(key) && !letters.has(key)));
    }
    if (this.wait > 0) {
      this.wait--;
      return;
    }
    const { ball } = this;
    ball.x += ball.dx;
    ball.y += ball.dy;
    if (ball.y < RADIUS || ball.y > HEIGHT - RADIUS) {
      ball.y = ball.y < RADIUS ? RADIUS : HEIGHT - RADIUS;
      ball.dy *= -1;
    }
    this.bounce(this.left, MARGIN + PADDLE_W, 1);
    this.bounce(this.right, WIDTH - MARGIN - PADDLE_W, -1);
    if (ball.x < -RADIUS) this.point(1);
    else if (ball.x > WIDTH + RADIUS) this.point(0);
  }

  /** Returns the ball from a paddle whose face is at `face`, sending it towards `way`. */
  private bounce(paddle: number, face: number, way: 1 | -1) {
    const { ball } = this;
    const reached = way === 1 ? ball.x - RADIUS <= face && ball.x > face - PADDLE_W : ball.x + RADIUS >= face && ball.x < face + PADDLE_W;
    if (Math.sign(ball.dx) === way || !reached || ball.y < paddle - RADIUS || ball.y > paddle + PADDLE_H + RADIUS) return;
    this.speed = Math.min(this.speed + 0.35, TOP_SPEED);
    const offset = (ball.y - paddle - PADDLE_H / 2) / (PADDLE_H / 2);
    ball.dx = way * this.speed;
    ball.dy = offset * this.speed * 0.8;
    ball.x = face + way * RADIUS;
  }

  private point(winner: 0 | 1) {
    this.points[winner]++;
    this.speed = START_SPEED;
    this.ball = { x: WIDTH / 2, y: HEIGHT / 2, dx: winner === 0 ? START_SPEED : -START_SPEED, dy: Math.random() * 4 - 2 };
    this.wait = SERVE_STEPS;
    if (this.points[winner] < TARGET) return;
    this.over = true;
    const names = this.mode === "computer" ? ["You win!", "The computer wins."] : ["Left player wins!", "Right player wins!"];
    this.result = `${names[winner]} ${this.points[0]}–${this.points[1]}`;
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.fillStyle = c.line;
    for (let y = 10; y < HEIGHT; y += 24) ctx.fillRect(WIDTH / 2 - 1, y, 2, 12);
    ctx.fillStyle = c.muted;
    ctx.font = "600 40px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(this.points[0]), WIDTH / 2 - 60, 54);
    ctx.fillText(String(this.points[1]), WIDTH / 2 + 60, 54);
    roundRect(ctx, MARGIN, this.left, PADDLE_W, PADDLE_H, 4, c.ink);
    roundRect(ctx, WIDTH - MARGIN - PADDLE_W, this.right, PADDLE_W, PADDLE_H, 4, c.ink);
    circle(ctx, this.ball.x, this.ball.y, RADIUS, c.red);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: (mode) => new PaddleDuel(mode), twoPlayers: true, noBest: true };
