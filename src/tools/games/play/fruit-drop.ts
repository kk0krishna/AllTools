/** Fruit Drop: equal fruit that touch grow into the next kind. Physics from matter.js. */
import Matter from "matter-js";
import { randomInt } from "../logic/random";
import { circle, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const { Bodies, Composite, Engine, Events } = Matter;

const WIDTH = 340;
const HEIGHT = 500;
const TOP_LINE = 92;
const WALL = 8;
const DROP_PAUSE = 32;
/** How long a fruit may rest above the line before the jar is full. */
const FULL_STEPS = 130;

const FRUIT = [
  { name: "cherry", r: 12, paint: "#c4161c" },
  { name: "strawberry", r: 17, paint: "#e0526a" },
  { name: "grape", r: 23, paint: "#7a5bb5" },
  { name: "mandarin", r: 29, paint: "#e3912b" },
  { name: "apple", r: 36, paint: "#b8261f" },
  { name: "pear", r: 44, paint: "#b7c04a" },
  { name: "peach", r: 52, paint: "#f0a58f" },
  { name: "coconut", r: 61, paint: "#8a6543" },
  { name: "melon", r: 70, paint: "#8fc27a" },
  { name: "watermelon", r: 82, paint: "#2f7d4f" },
] as const;
const DEALT = 4;

class FruitDrop implements Sim {
  score = 0;
  over = false;
  result?: string;
  private engine = Engine.create({ gravity: { x: 0, y: 1 } });
  private fruit = new Map<number, { size: number; body: Matter.Body; high: number }>();
  private merging: [number, number][] = [];
  private x = WIDTH / 2;
  private now = randomInt(DEALT);
  private next = randomInt(DEALT);
  private wait = 0;
  private biggest = 0;
  private pops: { x: number; y: number; r: number; life: number }[] = [];

  constructor() {
    const fixed = { isStatic: true, friction: 0.3 };
    Composite.add(this.engine.world, [
      Bodies.rectangle(WIDTH / 2, HEIGHT + 42, WIDTH * 2, 100, fixed),
      Bodies.rectangle(WALL - 50, HEIGHT / 2, 100, HEIGHT * 3, fixed),
      Bodies.rectangle(WIDTH - WALL + 50, HEIGHT / 2, 100, HEIGHT * 3, fixed),
    ]);
    const touch = ({ pairs }: Matter.IEventCollision<Matter.Engine>) => {
      for (const { bodyA, bodyB } of pairs) {
        const [a, b] = [this.fruit.get(bodyA.id), this.fruit.get(bodyB.id)];
        if (a && b && a.size === b.size && a.size < FRUIT.length - 1) this.merging.push([bodyA.id, bodyB.id]);
      }
    };
    Events.on(this.engine, "collisionStart", touch);
    Events.on(this.engine, "collisionActive", touch);
  }

  stats(): (readonly [string, string])[] {
    return [["Biggest", FRUIT[this.biggest].name]];
  }

  private add(size: number, x: number, y: number) {
    const body = Bodies.circle(x, y, FRUIT[size].r, { restitution: 0.12, friction: 0.25, density: 0.001 });
    this.fruit.set(body.id, { size, body, high: 0 });
    this.biggest = Math.max(this.biggest, size);
    Composite.add(this.engine.world, body);
  }

  pointer(x: number, _y: number, phase: "down" | "move" | "up") {
    this.x = x;
    if (phase === "up") this.press("fire");
  }

  press(key: Key) {
    if ((key !== "fire" && key !== "down") || this.wait > 0) return;
    this.add(this.now, this.x, TOP_LINE - 46);
    this.now = this.next;
    this.next = randomInt(DEALT);
    this.wait = DROP_PAUSE;
  }

  step(held: ReadonlySet<Key>) {
    this.x += ((held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0)) * 4;
    const { r } = FRUIT[this.now];
    this.x = Math.min(Math.max(this.x, WALL + r), WIDTH - WALL - r);
    this.wait = Math.max(this.wait - 1, 0);
    Engine.update(this.engine, 1000 / 60);
    for (const [first, second] of this.merging) {
      const [a, b] = [this.fruit.get(first), this.fruit.get(second)];
      // A fruit touching two others at once can only merge with one of them.
      if (!a || !b) continue;
      for (const { body } of [a, b]) {
        this.fruit.delete(body.id);
        Composite.remove(this.engine.world, body);
      }
      const [x, y] = [(a.body.position.x + b.body.position.x) / 2, (a.body.position.y + b.body.position.y) / 2];
      this.add(a.size + 1, x, y);
      this.score += ((a.size + 1) * (a.size + 2)) / 2;
      this.pops.push({ x, y, r: FRUIT[a.size + 1].r, life: 14 });
    }
    this.merging = [];
    this.pops = this.pops.map((pop) => ({ ...pop, life: pop.life - 1 })).filter((pop) => pop.life > 0);
    for (const fruit of this.fruit.values()) {
      fruit.high = fruit.body.position.y - FRUIT[fruit.size].r < TOP_LINE && fruit.body.speed < 1.2 ? fruit.high + 1 : 0;
      if (fruit.high > FULL_STEPS) this.over = true;
    }
    if (this.over) this.result = `The jar is full. You scored ${this.score}`;
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.fillStyle = c.line;
    ctx.fillRect(0, TOP_LINE, WALL, HEIGHT);
    ctx.fillRect(WIDTH - WALL, TOP_LINE, WALL, HEIGHT);
    ctx.fillRect(0, HEIGHT - WALL, WIDTH, WALL);
    ctx.strokeStyle = c.red;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(WALL, TOP_LINE);
    ctx.lineTo(WIDTH - WALL, TOP_LINE);
    ctx.stroke();
    if (this.wait === 0) {
      ctx.strokeStyle = c.muted;
      ctx.setLineDash([2, 8]);
      ctx.beginPath();
      ctx.moveTo(this.x, TOP_LINE - 46);
      ctx.lineTo(this.x, HEIGHT - WALL);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const { size, body } of this.fruit.values()) this.drawFruit(ctx, size, body.position.x, body.position.y, body.angle);
    if (this.wait === 0) this.drawFruit(ctx, this.now, this.x, TOP_LINE - 46, 0);
    for (const pop of this.pops) {
      ctx.strokeStyle = c.amber;
      ctx.lineWidth = pop.life / 3;
      ctx.beginPath();
      ctx.arc(pop.x, pop.y, pop.r + (14 - pop.life) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = c.muted;
    ctx.font = "600 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Next", 12, 20);
    this.drawFruit(ctx, this.next, 62, 18, 0);
  }

  private drawFruit(ctx: CanvasRenderingContext2D, size: number, x: number, y: number, angle: number) {
    const { r, paint } = FRUIT[size];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    circle(ctx, 0, 0, r - 0.5, paint);
    ctx.fillStyle = "rgb(255 255 255 / 0.28)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.42, r * 0.26, r * 0.15, -0.7, 0, Math.PI * 2);
    ctx.fill();
    if (size >= 8) {
      ctx.strokeStyle = "rgb(0 60 20 / 0.45)";
      ctx.lineWidth = r * 0.09;
      for (const bend of [-0.55, 0, 0.55]) {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.94);
        ctx.quadraticCurveTo(bend * r * 1.9, 0, 0, r * 0.94);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = "#4b6b32";
    ctx.lineWidth = Math.max(r * 0.08, 1.5);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.lineTo(r * 0.12, -r * 1.12);
    ctx.stroke();
    circle(ctx, -r * 0.26, r * 0.05, r * 0.08, "#111614");
    circle(ctx, r * 0.26, r * 0.05, r * 0.08, "#111614");
    ctx.strokeStyle = "#111614";
    ctx.lineWidth = Math.max(r * 0.05, 1);
    ctx.beginPath();
    ctx.arc(0, r * 0.16, r * 0.14, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new FruitDrop() };
