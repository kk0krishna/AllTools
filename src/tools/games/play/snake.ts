/** Snake, adapted from the CC0 "Basic Snake" by Steven Lambert (see SOURCES in ../metadata.ts). */
import { pick } from "../logic/random";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const CELLS = 20;
const GRID = 20;
const DIRECTIONS: Partial<Record<Key, readonly [number, number]>> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

class Snake implements Sim {
  score = 0;
  over = false;
  private cells = [4, 3, 2, 1].map((x) => ({ x, y: 10 }));
  private direction: readonly [number, number] = [1, 0];
  /** Turns waiting for their step, so two quick presses are both obeyed. */
  private turns: (readonly [number, number])[] = [];
  private food = { x: 14, y: 10 };
  private count = 0;

  press(key: Key) {
    const turn = DIRECTIONS[key];
    const last = this.turns.at(-1) ?? this.direction;
    // Only a turn to the side counts: the snake cannot run back into itself.
    if (turn && turn[0] !== last[0] && turn[1] !== last[1] && this.turns.length < 3) this.turns.push(turn);
  }

  step() {
    const wait = Math.max(4, 9 - Math.floor(this.score / 6));
    if (++this.count < wait) return;
    this.count = 0;
    this.direction = this.turns.shift() ?? this.direction;
    const head = {
      x: (this.cells[0].x + this.direction[0] + CELLS) % CELLS,
      y: (this.cells[0].y + this.direction[1] + CELLS) % CELLS,
    };
    const ate = head.x === this.food.x && head.y === this.food.y;
    if (!ate) this.cells.pop();
    if (this.cells.some((cell) => cell.x === head.x && cell.y === head.y)) {
      this.over = true;
      return;
    }
    this.cells.unshift(head);
    if (!ate) return;
    this.score++;
    const free = Array.from({ length: CELLS * CELLS }, (_, i) => ({ x: i % CELLS, y: Math.floor(i / CELLS) })).filter(
      (spot) => !this.cells.some((cell) => cell.x === spot.x && cell.y === spot.y),
    );
    if (free.length === 0) this.over = true;
    else this.food = pick(free);
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.fillStyle = c.line;
    for (let x = 0; x < CELLS; x++) for (let y = 0; y < CELLS; y++) ctx.fillRect(x * GRID + 9.5, y * GRID + 9.5, 1, 1);
    circle(ctx, this.food.x * GRID + GRID / 2, this.food.y * GRID + GRID / 2, GRID / 2 - 3, c.red);
    this.cells.forEach((cell, index) => roundRect(ctx, cell.x * GRID + 1, cell.y * GRID + 1, GRID - 2, GRID - 2, 5, index === 0 ? c.ink : c.green));
  }
}

export const config: ArcadeConfig = { width: CELLS * GRID, height: CELLS * GRID, create: () => new Snake(), arrows: true };
