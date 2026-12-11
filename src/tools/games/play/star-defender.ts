/** Star Defender: a shooter with growing waves, power-ups and a boss every fifth wave. */
import { pick, randomInt } from "../logic/random";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 360;
const HEIGHT = 520;
const SHIP = { w: 30, h: 30 };
const FIRE_EVERY = 11;
const HURT_STEPS = 90;
const BOSS_EVERY = 5;
const DROP_CHANCE = 0.09;

type EnemyKind = "drone" | "weaver" | "gunner" | "tank" | "boss";

interface Enemy {
  kind: EnemyKind;
  x: number;
  y: number;
  /** Where it entered, for the ones that sway. */
  home: number;
  age: number;
  life: number;
  size: number;
}

interface Shot {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

const KINDS: Record<EnemyKind, { life: number; size: number; points: number; speed: number; corners: number }> = {
  drone: { life: 1, size: 12, points: 10, speed: 1.5, corners: 3 },
  weaver: { life: 1, size: 11, points: 20, speed: 1.2, corners: 4 },
  gunner: { life: 2, size: 14, points: 30, speed: 0.8, corners: 5 },
  tank: { life: 6, size: 18, points: 60, speed: 0.55, corners: 6 },
  boss: { life: 60, size: 44, points: 500, speed: 0.6, corners: 8 },
};
const SPREAD: Record<number, number[]> = { 1: [0], 2: [-0.06, 0.06], 3: [-0.16, 0, 0.16], 4: [-0.22, -0.07, 0.07, 0.22] };

class StarDefender implements Sim {
  score = 0;
  over = false;
  private wave = 0;
  private lives = 3;
  private power = 1;
  private shield = 0;
  private hurt = 0;
  private time = 0;
  private ship = { x: WIDTH / 2, y: HEIGHT - 60 };
  private grab: { x: number; y: number } | null = null;
  private shots: Shot[] = [];
  private enemyShots: Shot[] = [];
  private enemies: Enemy[] = [];
  private waiting: { kind: EnemyKind; at: number; x: number }[] = [];
  private drops: { x: number; y: number; kind: "power" | "shield" | "life" }[] = [];
  private sparks: { x: number; y: number; dx: number; dy: number; life: number; red: boolean }[] = [];
  private stars = Array.from({ length: 60 }, () => ({ x: Math.random() * WIDTH, y: Math.random() * HEIGHT, speed: 0.4 + Math.random() * 1.6 }));

  stats(): (readonly [string, string | number])[] {
    return [["Wave", Math.max(this.wave, 1)], ["Lives", this.lives], ["Guns", this.power]];
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    // Dragging moves the ship by as much as the finger moves, so the finger never covers it.
    if (phase === "move" && this.grab) {
      this.ship.x += (x - this.grab.x) * 1.25;
      this.ship.y += (y - this.grab.y) * 1.25;
    }
    this.grab = phase === "up" ? null : { x, y };
  }

  private startWave() {
    this.wave++;
    this.time = 0;
    if (this.wave % BOSS_EVERY === 0) {
      this.waiting = [{ kind: "boss", at: 60, x: WIDTH / 2 }];
      return;
    }
    const kinds: EnemyKind[] = ["drone", "drone", "weaver"];
    if (this.wave >= 2) kinds.push("gunner");
    if (this.wave >= 4) kinds.push("tank", "weaver");
    this.waiting = Array.from({ length: 8 + this.wave * 2 }, (_, i) => ({ kind: pick(kinds), at: 40 + i * Math.max(34 - this.wave, 14), x: 24 + randomInt(WIDTH - 48) }));
  }

  step(held: ReadonlySet<Key>) {
    const { ship } = this;
    ship.x += ((held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0)) * 4.6;
    ship.y += ((held.has("down") ? 1 : 0) - (held.has("up") ? 1 : 0)) * 4.6;
    ship.x = Math.min(Math.max(ship.x, SHIP.w / 2), WIDTH - SHIP.w / 2);
    ship.y = Math.min(Math.max(ship.y, HEIGHT * 0.35), HEIGHT - SHIP.h / 2 - 4);
    this.time++;
    this.hurt = Math.max(this.hurt - 1, 0);

    if (this.waiting.length === 0 && this.enemies.length === 0) this.startWave();
    for (const { kind, x } of this.waiting.filter((next) => next.at <= this.time)) {
      const { life, size } = KINDS[kind];
      this.enemies.push({ kind, x, y: -size, home: x, age: 0, size, life: kind === "boss" ? life + this.wave * 6 : life + Math.floor(this.wave / 6) });
    }
    this.waiting = this.waiting.filter((next) => next.at > this.time);

    // The guns fire by themselves, which leaves both hands free to steer.
    if (this.time % FIRE_EVERY === 0) for (const angle of SPREAD[this.power]) this.shots.push({ x: ship.x + angle * 40, y: ship.y - 16, dx: Math.sin(angle) * 9, dy: -9 });
    this.moveEnemies();
    const fly = (shots: Shot[]) => shots.map((shot) => ({ ...shot, x: shot.x + shot.dx, y: shot.y + shot.dy })).filter(({ x, y }) => x > -10 && x < WIDTH + 10 && y > -10 && y < HEIGHT + 10);
    this.shots = fly(this.shots);
    this.enemyShots = fly(this.enemyShots);
    this.hitEnemies();
    this.hitShip();
    this.drops = this.drops.map((drop) => ({ ...drop, y: drop.y + 1.6 })).filter((drop) => {
      if (Math.hypot(drop.x - ship.x, drop.y - ship.y) > 26) return drop.y < HEIGHT + 12;
      if (drop.kind === "power") this.power = Math.min(this.power + 1, 4);
      if (drop.kind === "shield") this.shield = 2;
      if (drop.kind === "life") this.lives = Math.min(this.lives + 1, 5);
      this.score += 25;
      return false;
    });
    this.sparks = this.sparks.map((spark) => ({ ...spark, x: spark.x + spark.dx, y: spark.y + spark.dy, life: spark.life - 1 })).filter((spark) => spark.life > 0);
    this.stars.forEach((star) => (star.y = (star.y + star.speed) % HEIGHT));
  }

  private moveEnemies() {
    const { ship } = this;
    const aimed = (enemy: Enemy, speed: number, turn = 0): Shot => {
      const angle = Math.atan2(ship.y - enemy.y, ship.x - enemy.x) + turn;
      return { x: enemy.x, y: enemy.y + enemy.size / 2, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed };
    };
    for (const enemy of this.enemies) {
      enemy.age++;
      const { speed } = KINDS[enemy.kind];
      if (enemy.kind === "boss") {
        enemy.y = Math.min(enemy.y + speed, 80);
        enemy.x = WIDTH / 2 + Math.sin(enemy.age / 70) * (WIDTH / 2 - 60);
        if (enemy.y >= 80 && enemy.age % 48 === 0) for (const turn of [-0.4, -0.2, 0, 0.2, 0.4]) this.enemyShots.push(aimed(enemy, 2.6, turn));
        continue;
      }
      enemy.y += speed * (1 + this.wave * 0.03);
      if (enemy.kind === "weaver") enemy.x = enemy.home + Math.sin(enemy.age / 22) * 46;
      if (enemy.kind === "gunner" && enemy.age % 95 === 50 && enemy.y < HEIGHT * 0.6) this.enemyShots.push(aimed(enemy, 2.4));
    }
    this.enemies = this.enemies.filter((enemy) => enemy.y < HEIGHT + enemy.size);
  }

  private hitEnemies() {
    this.shots = this.shots.filter((shot) => {
      const enemy = this.enemies.find((other) => other.life > 0 && Math.hypot(other.x - shot.x, other.y - shot.y) < other.size + 3);
      if (!enemy) return true;
      enemy.life--;
      this.burst(shot.x, shot.y, 2, false);
      if (enemy.life > 0) return false;
      this.score += KINDS[enemy.kind].points;
      this.burst(enemy.x, enemy.y, enemy.kind === "boss" ? 50 : 10, true);
      if (enemy.kind === "boss") this.drops.push({ x: enemy.x - 20, y: enemy.y, kind: "life" }, { x: enemy.x + 20, y: enemy.y, kind: "power" });
      else if (Math.random() < DROP_CHANCE) this.drops.push({ x: enemy.x, y: enemy.y, kind: pick(["power", "power", "shield"] as const) });
      return false;
    });
    this.enemies = this.enemies.filter((enemy) => enemy.life > 0);
  }

  private hitShip() {
    if (this.hurt > 0) return;
    const { ship } = this;
    const struck = this.enemyShots.some((shot) => Math.hypot(shot.x - ship.x, shot.y - ship.y) < 12) || this.enemies.some((enemy) => Math.hypot(enemy.x - ship.x, enemy.y - ship.y) < enemy.size + 11);
    if (!struck) return;
    this.hurt = HURT_STEPS;
    this.enemyShots = [];
    this.burst(ship.x, ship.y, 16, true);
    if (this.shield > 0) {
      this.shield--;
      return;
    }
    this.lives--;
    this.power = Math.max(this.power - 1, 1);
    this.over = this.lives === 0;
  }

  private burst(x: number, y: number, count: number, red: boolean) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3 + 0.5;
      this.sparks.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, life: 12 + randomInt(18), red });
    }
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.fillStyle = c.muted;
    for (const star of this.stars) ctx.fillRect(star.x, star.y, star.speed, star.speed);
    for (const shot of this.shots) roundRect(ctx, shot.x - 1.5, shot.y - 7, 3, 12, 1.5, c.blue);
    for (const shot of this.enemyShots) circle(ctx, shot.x, shot.y, 4, c.red);
    for (const enemy of this.enemies) this.drawEnemy(ctx, enemy, c);
    for (const drop of this.drops) {
      circle(ctx, drop.x, drop.y, 11, { power: c.blue, shield: c.green, life: c.red }[drop.kind]);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText({ power: "P", shield: "S", life: "+" }[drop.kind], drop.x, drop.y + 4.5);
    }
    for (const spark of this.sparks) circle(ctx, spark.x, spark.y, Math.min(spark.life / 8, 2.4), spark.red ? c.amber : c.ink);
    if (this.over || (this.hurt > 0 && this.hurt % 10 < 5)) return;

    const { x, y } = this.ship;
    ctx.fillStyle = c.ink;
    ctx.beginPath();
    for (const [dx, dy] of [[0, -17], [8, 4], [16, 13], [0, 8], [-16, 13], [-8, 4]]) ctx.lineTo(x + dx, y + dy);
    ctx.fill();
    circle(ctx, x, y - 3, 3, c.red);
    roundRect(ctx, x - 3, y + 10, 6, 5 + Math.random() * 8, 3, c.amber);
    if (this.shield === 0) return;
    ctx.strokeStyle = c.green;
    ctx.lineWidth = this.shield * 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 23, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, { kind, x, y, size, life }: Enemy, c: Colours) {
    const paint = { drone: c.amber, weaver: c.green, gunner: c.red, tank: c.muted, boss: c.red }[kind];
    const { corners } = KINDS[kind];
    ctx.fillStyle = paint;
    ctx.beginPath();
    for (let i = 0; i < corners; i++) {
      const angle = (i / corners) * Math.PI * 2 + Math.PI / 2;
      ctx.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
    }
    ctx.fill();
    circle(ctx, x, y, size * 0.4, c.card);
    circle(ctx, x, y, size * 0.2, paint);
    if (kind !== "boss") return;
    roundRect(ctx, 20, 12, WIDTH - 40, 6, 3, c.line);
    roundRect(ctx, 20, 12, (WIDTH - 40) * (life / (KINDS.boss.life + this.wave * 6)), 6, 3, c.red);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new StarDefender() };
