/** Space Rocks: turn, thrust and shoot drifting rocks that split when hit. */
import { circle, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 640;
const HEIGHT = 420;
const TURN = 0.075;
const THRUST = 0.11;
const DRAG = 0.992;
const SHOT_SPEED = 7;
const SHOT_LIFE = 55;
const FIRE_EVERY = 12;
const SAFE_STEPS = 120;
const SIZES = [12, 24, 44];
const POINTS = [100, 50, 20];
const EXTRA_LIFE_AT = 5000;

interface Mover {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

interface Rock extends Mover {
  /** 0 small, 1 medium, 2 large. */
  size: number;
  spin: number;
  angle: number;
  edge: number[];
}

const move = <T extends Mover>(thing: T): T => ({ ...thing, x: (thing.x + thing.dx + WIDTH) % WIDTH, y: (thing.y + thing.dy + HEIGHT) % HEIGHT });

/** Shortest distance on a board whose edges meet. */
const apart = (a: Mover, b: Mover) => {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return Math.hypot(Math.min(dx, WIDTH - dx), Math.min(dy, HEIGHT - dy));
};

const newRock = (size: number, x: number, y: number, speed: number): Rock => {
  const way = Math.random() * Math.PI * 2;
  return { size, x, y, dx: Math.cos(way) * speed, dy: Math.sin(way) * speed, spin: (Math.random() - 0.5) * 0.04, angle: 0, edge: Array.from({ length: 11 }, () => 0.75 + Math.random() * 0.35) };
};

class SpaceRocks implements Sim {
  score = 0;
  over = false;
  private lives = 3;
  private level = 0;
  private safe = SAFE_STEPS;
  private cooling = 0;
  private nextLife = EXTRA_LIFE_AT;
  private thrusting = false;
  private ship = { x: WIDTH / 2, y: HEIGHT / 2, dx: 0, dy: 0, angle: -Math.PI / 2 };
  private rocks: Rock[] = [];
  private shots: (Mover & { life: number })[] = [];
  private dust: (Mover & { life: number })[] = [];

  stats(): (readonly [string, number])[] {
    return [["Lives", this.lives], ["Level", Math.max(this.level, 1)]];
  }

  step(held: ReadonlySet<Key>) {
    if (this.rocks.length === 0) {
      this.level++;
      this.safe = SAFE_STEPS;
      const edgeX = () => (Math.random() < 0.5 ? 0 : WIDTH - 1);
      this.rocks = Array.from({ length: 2 + this.level }, () => newRock(2, edgeX(), Math.random() * HEIGHT, 0.7 + this.level * 0.12));
    }
    const { ship } = this;
    ship.angle += ((held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0)) * TURN;
    this.thrusting = held.has("up");
    if (this.thrusting) {
      ship.dx += Math.cos(ship.angle) * THRUST;
      ship.dy += Math.sin(ship.angle) * THRUST;
    }
    this.ship = { ...move(ship), dx: ship.dx * DRAG, dy: ship.dy * DRAG };
    this.cooling = Math.max(this.cooling - 1, 0);
    this.safe = Math.max(this.safe - 1, 0);
    if (held.has("fire") && this.cooling === 0) {
      this.cooling = FIRE_EVERY;
      const [cos, sin] = [Math.cos(ship.angle), Math.sin(ship.angle)];
      this.shots.push({ x: ship.x + cos * 14, y: ship.y + sin * 14, dx: ship.dx + cos * SHOT_SPEED, dy: ship.dy + sin * SHOT_SPEED, life: SHOT_LIFE });
    }
    const age = <T extends Mover & { life: number }>(list: T[]) => list.map((thing) => ({ ...move(thing), life: thing.life - 1 })).filter((thing) => thing.life > 0);
    this.shots = age(this.shots);
    this.dust = age(this.dust);
    this.rocks = this.rocks.map((rock) => ({ ...move(rock), angle: rock.angle + rock.spin }));
    this.shots = this.shots.filter((shot) => {
      const rock = this.rocks.find((other) => apart(other, shot) < SIZES[other.size]);
      if (rock) this.breakRock(rock);
      return !rock;
    });
    if (this.score >= this.nextLife) {
      this.lives++;
      this.nextLife += EXTRA_LIFE_AT;
    }
    if (this.safe > 0 || !this.rocks.some((rock) => apart(rock, this.ship) < SIZES[rock.size] * 0.85 + 8)) return;
    this.puff(this.ship, 24);
    this.lives--;
    this.over = this.lives === 0;
    this.safe = SAFE_STEPS;
    this.ship = { x: WIDTH / 2, y: HEIGHT / 2, dx: 0, dy: 0, angle: -Math.PI / 2 };
  }

  private breakRock(rock: Rock) {
    this.score += POINTS[rock.size];
    this.puff(rock, 8);
    const pieces = rock.size === 0 ? [] : [0, 1].map(() => newRock(rock.size - 1, rock.x, rock.y, 1 + (2 - rock.size) * 0.5 + this.level * 0.12));
    this.rocks = [...this.rocks.filter((other) => other !== rock), ...pieces];
  }

  private puff({ x, y }: Mover, count: number) {
    for (let i = 0; i < count; i++) {
      const way = Math.random() * Math.PI * 2;
      const speed = Math.random() * 2.4;
      this.dust.push({ x, y, dx: Math.cos(way) * speed, dy: Math.sin(way) * speed, life: 15 + Math.random() * 25 });
    }
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    for (const rock of this.rocks) {
      ctx.strokeStyle = c.ink;
      ctx.fillStyle = c.line;
      ctx.beginPath();
      rock.edge.forEach((far, i) => {
        const angle = rock.angle + (i / rock.edge.length) * Math.PI * 2;
        ctx.lineTo(rock.x + Math.cos(angle) * far * SIZES[rock.size], rock.y + Math.sin(angle) * far * SIZES[rock.size]);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    for (const shot of this.shots) circle(ctx, shot.x, shot.y, 2.6, c.red);
    for (const speck of this.dust) circle(ctx, speck.x, speck.y, 1.5, c.amber);
    if (this.over || (this.safe > 0 && this.safe % 12 < 5)) return;
    const { x, y, angle } = this.ship;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (this.thrusting) {
      ctx.fillStyle = c.amber;
      ctx.beginPath();
      ctx.moveTo(-7, -5);
      ctx.lineTo(-14 - Math.random() * 9, 0);
      ctx.lineTo(-7, 5);
      ctx.fill();
    }
    ctx.fillStyle = c.ink;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 9);
    ctx.fill();
    ctx.restore();
  }
}

export const config: ArcadeConfig = {
  width: WIDTH,
  height: HEIGHT,
  create: () => new SpaceRocks(),
  buttons: [
    { key: "left", label: "Turn left", sign: "⟲", side: "left" },
    { key: "right", label: "Turn right", sign: "⟳", side: "left" },
    { key: "up", label: "Thrust", sign: "▲", side: "right" },
    { key: "fire", label: "Fire", sign: "●", side: "right" },
  ],
};
