/** Brick Breaker, adapted from the CC0 "Basic Breakout" by Steven Lambert (see SOURCES in ../metadata.ts). */
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 400;
const HEIGHT = 480;
const COLS = 10;
const ROWS = 6;
const GAP = 4;
const BRICK_W = (WIDTH - GAP * (COLS + 1)) / COLS;
const BRICK_H = 16;
const TOP = 56;
const PADDLE_W = 76;
const PADDLE_H = 12;
const PADDLE_Y = HEIGHT - 36;
const RADIUS = 6;
const BOUNCE_ANGLE = Math.PI / 3;

interface Brick {
  x: number;
  y: number;
  row: number;
}

const newWall = (): Brick[] =>
  Array.from({ length: ROWS * COLS }, (_, i) => ({
    x: GAP + (i % COLS) * (BRICK_W + GAP),
    y: TOP + Math.floor(i / COLS) * (BRICK_H + GAP),
    row: Math.floor(i / COLS),
  }));

class BrickBreaker implements Sim {
  score = 0;
  over = false;
  private balls = 3;
  private level = 1;
  private bricks = newWall();
  private paddle = WIDTH / 2 - PADDLE_W / 2;
  private ball = { x: WIDTH / 2, y: PADDLE_Y - RADIUS, dx: 0, dy: 0 };

  stats(): (readonly [string, number])[] {
    return [["Balls", this.balls], ["Level", this.level]];
  }

  private get resting() {
    return this.ball.dx === 0 && this.ball.dy === 0;
  }
  private get speed() {
    return Math.min(4 + this.level * 0.5, 7);
  }

  press(key: Key) {
    if ((key !== "fire" && key !== "up") || !this.resting) return;
    this.ball.dx = this.speed * 0.4;
    this.ball.dy = -this.speed * 0.9;
  }

  pointer(x: number, _y: number, phase: "down" | "move" | "up") {
    this.paddle = x - PADDLE_W / 2;
    if (phase === "down") this.press("fire");
  }

  step(held: ReadonlySet<Key>) {
    if (held.has("left")) this.paddle -= 7;
    if (held.has("right")) this.paddle += 7;
    this.paddle = Math.min(Math.max(this.paddle, 0), WIDTH - PADDLE_W);
    const { ball } = this;
    if (this.resting) {
      ball.x = this.paddle + PADDLE_W / 2;
      ball.y = PADDLE_Y - RADIUS;
      return;
    }
    ball.x += ball.dx;
    ball.y += ball.dy;
    if (ball.x < RADIUS || ball.x > WIDTH - RADIUS) {
      ball.x = ball.x < RADIUS ? RADIUS : WIDTH - RADIUS;
      ball.dx *= -1;
    }
    if (ball.y < RADIUS) {
      ball.y = RADIUS;
      ball.dy *= -1;
    }
    if (ball.y > HEIGHT + RADIUS) {
      this.balls--;
      ball.dx = ball.dy = 0;
      this.over = this.balls === 0;
      return;
    }
    const onPaddle = ball.dy > 0 && ball.y + RADIUS >= PADDLE_Y && ball.y < PADDLE_Y + PADDLE_H && ball.x > this.paddle - RADIUS && ball.x < this.paddle + PADDLE_W + RADIUS;
    if (onPaddle) {
      const offset = (ball.x - this.paddle - PADDLE_W / 2) / (PADDLE_W / 2 + RADIUS);
      ball.dx = this.speed * Math.sin(offset * BOUNCE_ANGLE);
      ball.dy = -this.speed * Math.cos(offset * BOUNCE_ANGLE);
      ball.y = PADDLE_Y - RADIUS;
    }
    this.hitBrick();
  }

  private hitBrick() {
    const { ball } = this;
    const hit = this.bricks.find(
      (brick) => ball.x + RADIUS > brick.x && ball.x - RADIUS < brick.x + BRICK_W && ball.y + RADIUS > brick.y && ball.y - RADIUS < brick.y + BRICK_H,
    );
    if (!hit) return;
    this.bricks = this.bricks.filter((brick) => brick !== hit);
    this.score += (ROWS - hit.row) * 10;
    // From above or below the ball was outside the brick's height one step ago; otherwise it came from the side.
    const before = ball.y - ball.dy;
    if (before + RADIUS <= hit.y || before - RADIUS >= hit.y + BRICK_H) ball.dy *= -1;
    else ball.dx *= -1;
    if (this.bricks.length > 0) return;
    this.level++;
    this.bricks = newWall();
    ball.dx = ball.dy = 0;
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    const rows = [c.red, c.red, c.amber, c.amber, c.green, c.blue];
    this.bricks.forEach((brick) => roundRect(ctx, brick.x, brick.y, BRICK_W, BRICK_H, 3, rows[brick.row]));
    roundRect(ctx, this.paddle, PADDLE_Y, PADDLE_W, PADDLE_H, 6, c.ink);
    circle(ctx, this.ball.x, this.ball.y, RADIUS, c.ink);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new BrickBreaker() };
