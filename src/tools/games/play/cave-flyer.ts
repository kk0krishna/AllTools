/** Cave Flyer, adapted from the CC0 "Basic Classic Helicopter" by Steven Lambert (see SOURCES in ../metadata.ts). */
import { randomInt } from "../logic/random";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 600;
const HEIGHT = 400;
const SPEED = 4;
const GRAVITY = 0.22;
const LIFT = -0.46;
const TOP_SPEED = 5;
const CRAFT = { x: 120, w: 40, h: 20 };
const PILLAR = { w: 30, h: 80 };
const WIDEST = 330;
const NARROWEST = 230;

/** A stretch of roof. The floor follows it, `gap` lower down. */
interface Tunnel {
  x: number;
  width: number;
  start: number;
  end: number;
}

class CaveFlyer implements Sim {
  score = 0;
  over = false;
  private y = HEIGHT / 2 - CRAFT.h / 2;
  private dy = 0;
  private pressing = false;
  private distance = 0;
  private tunnels: Tunnel[] = [{ x: 0, width: WIDTH * 1.2, start: 30, end: 30 }];
  private pillars: { x: number; y: number }[] = [];

  private get gap() {
    return Math.max(WIDEST - this.distance / 120, NARROWEST);
  }

  pointer(_x: number, _y: number, phase: "down" | "move" | "up") {
    if (phase !== "move") this.pressing = phase === "down";
  }

  private roofAt(x: number) {
    const tunnel = this.tunnels.find((part) => x >= part.x && x <= part.x + part.width) ?? this.tunnels[0];
    return tunnel.start + ((x - tunnel.x) / tunnel.width) * (tunnel.end - tunnel.start);
  }

  step(held: ReadonlySet<Key>) {
    const climbing = this.pressing || held.has("fire") || held.has("up");
    this.dy = Math.min(Math.max(this.dy + GRAVITY + (climbing ? LIFT : 0), -TOP_SPEED), TOP_SPEED);
    this.y += this.dy;
    this.distance += SPEED;
    this.score = Math.floor(this.distance / 50);
    this.tunnels = this.tunnels.map((part) => ({ ...part, x: part.x - SPEED })).filter((part) => part.x + part.width > -10);
    this.pillars = this.pillars.map((pillar) => ({ ...pillar, x: pillar.x - SPEED })).filter((pillar) => pillar.x + PILLAR.w > 0);
    const last = this.tunnels.at(-1)!;
    if (last.x + last.width <= WIDTH + 10) {
      this.tunnels.push({ x: last.x + last.width, width: 200 + randomInt(250), start: last.end, end: 10 + randomInt(HEIGHT - this.gap - 20) });
    }
    const furthest = this.pillars.at(-1)?.x ?? WIDTH * 0.6;
    if (furthest < WIDTH * 0.45 || (this.pillars.length === 0 && this.distance > 300)) {
      const roof = this.roofAt(WIDTH);
      this.pillars.push({ x: WIDTH, y: roof + 30 + randomInt(this.gap - PILLAR.h - 60) });
    }
    const roof = Math.max(this.roofAt(CRAFT.x), this.roofAt(CRAFT.x + CRAFT.w));
    const floor = Math.min(this.roofAt(CRAFT.x), this.roofAt(CRAFT.x + CRAFT.w)) + this.gap;
    const hitPillar = this.pillars.some(
      (pillar) => CRAFT.x + CRAFT.w - 4 > pillar.x && CRAFT.x + 4 < pillar.x + PILLAR.w && this.y + CRAFT.h - 3 > pillar.y && this.y + 3 < pillar.y + PILLAR.h,
    );
    this.over = this.y < roof || this.y + CRAFT.h > floor || hitPillar;
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.fillStyle = c.green;
    for (const { x, width, start, end } of this.tunnels) {
      for (const [edge, offset] of [[0, 0], [HEIGHT, this.gap]]) {
        ctx.beginPath();
        ctx.moveTo(x - 0.5, edge);
        ctx.lineTo(x - 0.5, start + offset);
        ctx.lineTo(x + width + 0.5, end + offset);
        ctx.lineTo(x + width + 0.5, edge);
        ctx.fill();
      }
    }
    this.pillars.forEach((pillar) => roundRect(ctx, pillar.x, pillar.y, PILLAR.w, PILLAR.h, 4, c.green));
    roundRect(ctx, CRAFT.x, this.y, CRAFT.w, CRAFT.h, 10, this.over ? c.red : c.ink);
    ctx.fillStyle = c.ink;
    ctx.fillRect(CRAFT.x - 8, this.y + 2, 10, 4);
    circle(ctx, CRAFT.x + CRAFT.w - 11, this.y + 8, 4, c.card);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new CaveFlyer() };
