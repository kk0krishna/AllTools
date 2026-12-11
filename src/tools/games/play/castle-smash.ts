/** Castle Smash: a catapult against wooden and stone towers, with real physics from matter.js. */
import Matter from "matter-js";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const { Bodies, Body, Composite, Engine, Events } = Matter;

const WIDTH = 680;
const HEIGHT = 400;
const GROUND = HEIGHT - 34;
const SLING = { x: 110, y: GROUND - 92 };
const PULL = 92;
const POWER = 0.225;
const BALL = 12;
const BREAK_SPEED = 3.4;
const SETTLED_STEPS = 70;
const LONGEST_FLIGHT = 420;

type Part = "wood" | "stone" | "guard";
/** Part, middle x, bottom y above the ground, width, height. */
type Plan = readonly (readonly [Part, number, number, number, number])[];

const tower = (x: number, floors: number, part: Part = "wood"): Plan =>
  Array.from({ length: floors }, (_, i) => i * 62).flatMap((y) => [
    [part, x - 26, y, 12, 50],
    [part, x + 26, y, 12, 50],
    [part, x, y + 50, 76, 12],
    ["guard", x, y, 22, 24],
  ]);

const LEVELS: readonly { balls: number; plan: Plan }[] = [
  { balls: 3, plan: tower(480, 1) },
  { balls: 3, plan: tower(480, 2) },
  { balls: 4, plan: [...tower(420, 1), ...tower(540, 2)] },
  { balls: 4, plan: [["stone", 380, 0, 20, 70], ...tower(470, 2), ["guard", 580, 0, 22, 24]] },
  { balls: 4, plan: [...tower(470, 3), ["stone", 560, 0, 44, 44], ["guard", 560, 44, 22, 24]] },
  { balls: 5, plan: [["stone", 400, 0, 22, 100], ...tower(480, 1, "stone"), ...tower(590, 3)] },
  { balls: 5, plan: [...tower(430, 2, "stone"), ...tower(530, 3), ["guard", 625, 0, 22, 24]] },
  { balls: 6, plan: [["stone", 370, 0, 24, 120], ...tower(450, 3, "stone"), ...tower(560, 3), ["stone", 640, 0, 24, 60], ["guard", 640, 60, 22, 24]] },
];

const TOUGHNESS: Record<Part, number> = { wood: 3, stone: 9, guard: 1 };
const POINTS: Record<Part, number> = { wood: 20, stone: 50, guard: 250 };

class CastleSmash implements Sim {
  score = 0;
  over = false;
  result?: string;
  private level = 0;
  private balls = 0;
  private engine = Engine.create();
  private parts = new Map<number, { part: Part; life: number; body: Matter.Body }>();
  private ball: Matter.Body | null = null;
  private flying = 0;
  private quiet = 0;
  private pull = { x: -60, y: 26 };
  private aiming = false;
  private dust: { x: number; y: number; dx: number; dy: number; life: number; part: Part }[] = [];

  constructor() {
    this.build();
  }

  private build() {
    this.engine = Engine.create({ gravity: { x: 0, y: 1 } });
    this.parts.clear();
    this.ball = null;
    this.quiet = 0;
    const { balls, plan } = LEVELS[this.level % LEVELS.length];
    this.balls = balls;
    Composite.add(this.engine.world, Bodies.rectangle(WIDTH / 2, GROUND + 50, WIDTH * 3, 100, { isStatic: true, friction: 1 }));
    for (const [part, x, up, w, h] of plan) {
      const body = Bodies.rectangle(x, GROUND - up - h / 2, w, h, { density: part === "stone" ? 0.004 : 0.0016, friction: 0.7, restitution: 0.02 });
      this.parts.set(body.id, { part, life: TOUGHNESS[part], body });
      Composite.add(this.engine.world, body);
    }
    // Let the towers settle before anything counts as a hit.
    for (let i = 0; i < 40; i++) Engine.update(this.engine, 1000 / 60);
    Events.on(this.engine, "collisionStart", ({ pairs }) => {
      for (const { bodyA, bodyB } of pairs) {
        const force = Math.hypot(bodyA.velocity.x - bodyB.velocity.x, bodyA.velocity.y - bodyB.velocity.y);
        if (force > BREAK_SPEED) for (const body of [bodyA, bodyB]) this.damage(body.id, force / BREAK_SPEED);
      }
    });
  }

  private damage(id: number, amount: number) {
    const hit = this.parts.get(id);
    if (hit) hit.life -= amount;
  }

  stats(): (readonly [string, number])[] {
    return [["Castle", this.level + 1], ["Shots", this.balls], ["Guards", this.guards]];
  }

  private get guards() {
    return [...this.parts.values()].filter(({ part }) => part === "guard").length;
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    if (this.ball) return;
    if (phase === "down") this.aiming = true;
    if (this.aiming) this.setPull(x - SLING.x, y - SLING.y);
    if (phase === "up" && this.aiming) {
      this.aiming = false;
      if (Math.hypot(this.pull.x, this.pull.y) > 14) this.press("fire");
    }
  }

  private setPull(x: number, y: number) {
    const far = Math.hypot(x, y);
    const part = Math.min(PULL / (far || 1), 1);
    this.pull = { x: Math.min(x * part, -6), y: y * part };
  }

  press(key: Key) {
    if (key !== "fire" || this.ball || this.balls === 0) return;
    this.ball = Bodies.circle(SLING.x + this.pull.x, SLING.y + this.pull.y, BALL, { density: 0.006, friction: 0.5, restitution: 0.25 });
    Body.setVelocity(this.ball, { x: -this.pull.x * POWER, y: -this.pull.y * POWER });
    Composite.add(this.engine.world, this.ball);
    this.balls--;
    this.flying = 0;
    this.quiet = 0;
  }

  step(held: ReadonlySet<Key>) {
    if (!this.ball && !this.aiming) {
      const turn = ((held.has("up") ? 1 : 0) - (held.has("down") ? 1 : 0)) * 0.015;
      const stretch = ((held.has("left") ? 1 : 0) - (held.has("right") ? 1 : 0)) * 0.9;
      const far = Math.min(Math.max(Math.hypot(this.pull.x, this.pull.y) + stretch, 20), PULL);
      const angle = Math.atan2(this.pull.y, this.pull.x) - turn;
      this.setPull(Math.cos(angle) * far, Math.sin(angle) * far);
    }
    Engine.update(this.engine, 1000 / 60);
    for (const [id, { part, life, body }] of this.parts) {
      if (life > 0 && body.position.x < WIDTH + 40) continue;
      this.parts.delete(id);
      Composite.remove(this.engine.world, body);
      this.score += POINTS[part];
      for (let i = 0; i < 8; i++) this.dust.push({ x: body.position.x, y: body.position.y, dx: (Math.random() - 0.5) * 5, dy: -Math.random() * 4, life: 34, part });
    }
    this.dust = this.dust.map((speck) => ({ ...speck, x: speck.x + speck.dx, y: speck.y + speck.dy, dy: speck.dy + 0.18, life: speck.life - 1 })).filter((speck) => speck.life > 0);
    if (!this.ball) return;

    this.flying++;
    const gone = this.ball.position.x > WIDTH + 30 || this.ball.position.x < -30;
    const moving = !gone && this.ball.speed > 0.35;
    this.quiet = moving ? 0 : this.quiet + 1;
    if (this.quiet < SETTLED_STEPS && this.flying < LONGEST_FLIGHT && this.guards > 0) return;
    Composite.remove(this.engine.world, this.ball);
    this.ball = null;
    if (this.guards === 0) {
      this.score += this.balls * 200;
      this.level++;
      this.build();
    } else if (this.balls === 0) {
      this.over = true;
      this.result = `The castle stands. You took ${this.level} and scored ${this.score}`;
    }
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.fillStyle = c.blue;
    ctx.globalAlpha = 0.16;
    ctx.fillRect(0, 0, WIDTH, GROUND);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = c.green;
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    for (let x = 0; x <= WIDTH; x += 10) ctx.lineTo(x, GROUND - 46 - 24 * Math.sin(x / 90) - 12 * Math.sin(x / 37));
    ctx.lineTo(WIDTH, GROUND);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.green;
    ctx.fillRect(0, GROUND, WIDTH, HEIGHT - GROUND);

    for (const { part, body, life } of this.parts.values()) this.drawPart(ctx, c, part, body, life);
    for (const speck of this.dust) circle(ctx, speck.x, speck.y, 3, speck.part === "stone" ? c.muted : speck.part === "guard" ? c.red : "#b88a5a");

    const ready = !this.ball && this.balls > 0;
    const hand = ready ? { x: SLING.x + this.pull.x, y: SLING.y + this.pull.y } : SLING;
    if (ready) {
      // Where the shot goes, worked out with the same step the physics engine takes.
      let [x, y, dx, dy] = [hand.x, hand.y, -this.pull.x * POWER, -this.pull.y * POWER];
      for (let i = 1; i < 46; i++) {
        dy += 0.001 * (1000 / 60) ** 2;
        x += dx;
        y += dy;
        dx *= 0.99;
        dy *= 0.99;
        if (i % 4 === 0 && y < GROUND) circle(ctx, x, y, 2.4, c.muted);
      }
    }
    ctx.lineCap = "round";
    ctx.strokeStyle = "#6b5331";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(SLING.x, GROUND);
    ctx.lineTo(SLING.x, SLING.y + 34);
    ctx.moveTo(SLING.x - 13, SLING.y);
    ctx.quadraticCurveTo(SLING.x - 13, SLING.y + 30, SLING.x, SLING.y + 34);
    ctx.quadraticCurveTo(SLING.x + 13, SLING.y + 30, SLING.x + 13, SLING.y);
    ctx.stroke();
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(SLING.x - 13, SLING.y);
    ctx.lineTo(hand.x, hand.y);
    ctx.lineTo(SLING.x + 13, SLING.y);
    ctx.stroke();
    if (ready) circle(ctx, hand.x, hand.y, BALL, c.ink);
    if (this.ball) circle(ctx, this.ball.position.x, this.ball.position.y, BALL, c.ink);
    for (let i = 0; i < this.balls - (ready ? 1 : 0); i++) circle(ctx, 22 + i * 24, GROUND + 16, 8, c.ink);
  }

  private drawPart(ctx: CanvasRenderingContext2D, c: Colours, part: Part, body: Matter.Body, life: number) {
    const plan = body.vertices;
    const w = Math.hypot(plan[1].x - plan[0].x, plan[1].y - plan[0].y);
    const h = Math.hypot(plan[2].x - plan[1].x, plan[2].y - plan[1].y);
    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.angle);
    roundRect(ctx, -w / 2, -h / 2, w, h, part === "guard" ? 8 : 2, part === "stone" ? "#8b938f" : part === "guard" ? c.red : "#b88a5a");
    if (part === "guard") {
      circle(ctx, -5, -3, 3, "#ffffff");
      circle(ctx, 5, -3, 3, "#ffffff");
      circle(ctx, -5, -3, 1.4, "#111614");
      circle(ctx, 5, -3, 1.4, "#111614");
    } else {
      ctx.strokeStyle = "rgb(0 0 0 / 0.3)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      if (life < TOUGHNESS[part] * 0.6) {
        ctx.beginPath();
        ctx.moveTo(-w / 2, -h / 4);
        ctx.lineTo(0, 0);
        ctx.lineTo(w / 2, -h / 8);
        ctx.moveTo(0, 0);
        ctx.lineTo(-w / 6, h / 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new CastleSmash() };
