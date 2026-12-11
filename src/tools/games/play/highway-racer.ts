/**
 * Highway Racer. The road, hills and curves are drawn with the method of
 * https://github.com/jakesgordon/javascript-racer (3e8a060), MIT, (c) 2012-2016 Jake Gordon.
 * None of its pictures or music are used; everything on the road is drawn here.
 */
import { roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 640;
const HEIGHT = 400;
const SEGMENT = 200;
const ROAD = 2000;
const CAMERA_HEIGHT = 1000;
const CAMERA_DEPTH = 1 / Math.tan((50 * Math.PI) / 180);
const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
const DRAW_DISTANCE = 140;
const TOP_SPEED = SEGMENT * 0.95;
const OFF_ROAD_SPEED = TOP_SPEED / 4;
const START_SECONDS = 45;
const CHECKPOINT_SECONDS = 20;
const CHECKPOINT_EVERY = 1150;
const CARS = 130;

interface Segment {
  y1: number;
  y2: number;
  curve: number;
  /** Trees, posts and signs, by distance from the middle of the road. */
  scenery: { offset: number; kind: "tree" | "post" | "sign" }[];
}

interface Car {
  z: number;
  offset: number;
  speed: number;
  paint: "red" | "amber" | "green" | "blue";
}

interface Projected {
  x: number;
  y: number;
  w: number;
  scale: number;
}

const easeIn = (a: number, b: number, part: number) => a + (b - a) * part ** 2;
const easeInOut = (a: number, b: number, part: number) => a + (b - a) * (0.5 - Math.cos(part * Math.PI) / 2);

function buildTrack(): Segment[] {
  const track: Segment[] = [];
  const lastY = () => track.at(-1)?.y2 ?? 0;
  const add = (enter: number, hold: number, leave: number, curve: number, hill: number) => {
    const startY = lastY();
    const endY = startY + hill * SEGMENT;
    const total = enter + hold + leave;
    for (let n = 0; n < total; n++) {
      const bend = n < enter ? easeIn(0, curve, n / enter) : n < enter + hold ? curve : easeInOut(curve, 0, (n - enter - hold) / leave);
      track.push({ y1: lastY(), y2: easeInOut(startY, endY, (n + 1) / total), curve: bend, scenery: [] });
    }
  };
  add(50, 50, 50, 0, 0);
  for (let i = 0; i < 26; i++) {
    const length = 30 + Math.floor(Math.random() * 60);
    const way = Math.random() < 0.5 ? -1 : 1;
    // Hills pull back to level ground, so the road never climbs away for ever.
    const hill = Math.round((Math.random() - 0.5) * 60 - lastY() / SEGMENT / 2);
    add(length, length, length, i % 4 === 0 ? 0 : way * (1.5 + Math.random() * 4.5), hill);
  }
  add(100, 100, 100, 0, -lastY() / SEGMENT);
  track.forEach((segment, index) => {
    if (index % 5 === 0) segment.scenery.push({ offset: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 4), kind: "tree" });
    if (index % 20 === 0) segment.scenery.push({ offset: -1.15, kind: "post" }, { offset: 1.15, kind: "post" });
    if (index > 0 && index % CHECKPOINT_EVERY === 0) segment.scenery.push({ offset: -1.35, kind: "sign" }, { offset: 1.35, kind: "sign" });
  });
  return track;
}

class HighwayRacer implements Sim {
  score = 0;
  over = false;
  result?: string;
  private track = buildTrack();
  private length = this.track.length * SEGMENT;
  private position = 0;
  private travelled = 0;
  private speed = 0;
  private x = 0;
  private seconds = START_SECONDS;
  private passed = 0;
  private sky = 0;
  private lean = 0;
  private touch = 0;
  private notice = { text: "", steps: 0 };
  private cars: Car[] = Array.from({ length: CARS }, (_, i) => ({
    z: ((i + 2) / CARS) * this.length,
    offset: -0.7 + (i % 3) * 0.7,
    speed: TOP_SPEED * (0.25 + Math.random() * 0.4),
    paint: (["red", "amber", "green", "blue"] as const)[i % 4],
  }));

  stats(): (readonly [string, string | number])[] {
    return [["Time", Math.ceil(Math.max(this.seconds, 0))], ["km/h", Math.round((this.speed / TOP_SPEED) * 220)], ["Passed", this.passed]];
  }

  pointer(x: number, _y: number, phase: "down" | "move" | "up") {
    this.touch = phase === "up" ? 0 : x < WIDTH / 2 ? -1 : 1;
  }

  private at(z: number) {
    return this.track[Math.floor(z / SEGMENT) % this.track.length];
  }

  step(held: ReadonlySet<Key>) {
    const part = this.speed / TOP_SPEED;
    const way = this.touch || (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
    const here = this.at(this.position + PLAYER_Z);
    this.lean = this.lean * 0.8 + way * 0.2;
    this.x += way * 0.035 * part - 0.013 * part * part * here.curve * 0.3;
    this.x = Math.min(Math.max(this.x, -2.2), 2.2);
    // The car always accelerates, so one thumb is enough; down or the brake slows it.
    this.speed += held.has("down") ? -TOP_SPEED / 45 : TOP_SPEED / 260;
    if (Math.abs(this.x) > 1 && this.speed > OFF_ROAD_SPEED) this.speed -= TOP_SPEED / 60;
    this.speed = Math.min(Math.max(this.speed, 0), TOP_SPEED);

    const me = (this.position + PLAYER_Z) % this.length;
    for (const car of this.cars) {
      const before = (car.z - me + this.length) % this.length;
      car.z = (car.z + car.speed) % this.length;
      const after = (car.z - me - this.speed + this.length * 2) % this.length;
      if (before > SEGMENT * 2 || after < this.length / 2 || car.speed > this.speed) continue;
      // The car goes from just ahead to just behind in this step: either a pass or a crash.
      if (Math.abs(car.offset - this.x) < 0.42) {
        this.speed = car.speed * 0.5;
        car.z = (me + SEGMENT * 1.5) % this.length;
        this.notice = { text: "Crash!", steps: 40 };
      } else this.passed++;
    }

    const before = Math.floor(this.travelled / SEGMENT / CHECKPOINT_EVERY);
    this.position = (this.position + this.speed) % this.length;
    this.travelled += this.speed;
    this.sky += here.curve * part * 0.8;
    if (Math.floor(this.travelled / SEGMENT / CHECKPOINT_EVERY) > before) {
      this.seconds += CHECKPOINT_SECONDS;
      this.notice = { text: `Checkpoint +${CHECKPOINT_SECONDS} s`, steps: 110 };
    }
    this.notice.steps = Math.max(this.notice.steps - 1, 0);
    this.score = Math.floor(this.travelled / SEGMENT) + this.passed * 25;
    this.seconds -= 1 / 60;
    if (this.seconds > 0) return;
    this.over = true;
    this.result = `Out of time after ${(this.travelled / SEGMENT / 100).toFixed(1)} km. You scored ${this.score}`;
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    this.drawSky(ctx, c);
    const base = Math.floor(this.position / SEGMENT);
    const basePart = (this.position % SEGMENT) / SEGMENT;
    const mine = this.at(this.position + PLAYER_Z);
    const minePart = ((this.position + PLAYER_Z) % SEGMENT) / SEGMENT;
    const groundY = mine.y1 + (mine.y2 - mine.y1) * minePart;
    const project = (n: number, worldY: number, shift: number): Projected => {
      const z = n * SEGMENT - basePart * SEGMENT;
      const scale = CAMERA_DEPTH / Math.max(z, 1);
      return {
        scale,
        x: WIDTH / 2 + (scale * (-this.x * ROAD + shift) * WIDTH) / 2,
        y: HEIGHT / 2 - (scale * (worldY - groundY - CAMERA_HEIGHT) * HEIGHT) / 2,
        w: (scale * ROAD * WIDTH) / 2,
      };
    };

    const drawn: { near: Projected; far: Projected; clip: number; segment: Segment; index: number }[] = [];
    let horizon = HEIGHT;
    let shift = 0;
    let bend = -(this.track[base % this.track.length].curve * basePart);
    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const index = (base + n) % this.track.length;
      const segment = this.track[index];
      const near = project(n, segment.y1, shift);
      const far = project(n + 1, segment.y2, shift + bend);
      shift += bend;
      bend += segment.curve;
      drawn.push({ near, far, clip: horizon, segment, index });
      if (n * SEGMENT - basePart * SEGMENT <= CAMERA_DEPTH || far.y >= near.y || far.y >= horizon) continue;
      this.drawRoad(ctx, c, near, far, index, n / DRAW_DISTANCE);
      horizon = far.y;
    }

    const carsAt = new Map<number, Car[]>();
    for (const car of this.cars) {
      const index = Math.floor(car.z / SEGMENT);
      carsAt.set(index, [...(carsAt.get(index) ?? []), car]);
    }
    // Far things first, so near ones cover them.
    for (const { near, far, clip, segment, index } of drawn.slice(1).reverse()) {
      const start = index * SEGMENT;
      for (const car of carsAt.get(index) ?? []) {
        const part = (car.z - start) / SEGMENT;
        const scale = near.scale + (far.scale - near.scale) * part;
        const x = near.x + (far.x - near.x) * part + (scale * car.offset * ROAD * WIDTH) / 2;
        this.drawCar(ctx, x, near.y + (far.y - near.y) * part, scale * 190_000, c[car.paint], c, 0, clip);
      }
      for (const { offset, kind } of segment.scenery) this.drawScenery(ctx, c, near.x + (near.scale * offset * ROAD * WIDTH) / 2, near.y, near.scale, kind, clip);
    }
    const bounce = Math.random() * 1.5 * (this.speed / TOP_SPEED) * (Math.abs(this.x) > 1 ? 4 : 1);
    this.drawCar(ctx, WIDTH / 2, HEIGHT - 18 - bounce, 150, c.red, c, this.lean, HEIGHT);
    if (this.notice.steps === 0) return;
    ctx.fillStyle = c.ink;
    ctx.font = "700 30px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(this.notice.text, WIDTH / 2, 92);
  }

  private drawSky(ctx: CanvasRenderingContext2D, c: Colours) {
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT / 2);
    sky.addColorStop(0, c.blue);
    sky.addColorStop(1, c.card);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (const [height, speed, alpha] of [[70, 0.25, 0.35], [42, 0.5, 0.6]]) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = c.green;
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT / 2 + 30);
      for (let x = 0; x <= WIDTH; x += 8) {
        const at = (x + this.sky * speed) / 60;
        ctx.lineTo(x, HEIGHT / 2 + 12 - height * (0.5 + 0.3 * Math.sin(at) + 0.2 * Math.sin(at * 2.7)));
      }
      ctx.lineTo(WIDTH, HEIGHT / 2 + 30);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawRoad(ctx: CanvasRenderingContext2D, c: Colours, near: Projected, far: Projected, index: number, away: number) {
    const light = Math.floor(index / 3) % 2 === 0;
    const band = (nearW: number, farW: number, colour: string, shift = 0) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(near.x - nearW + near.w * shift, near.y + 0.5);
      ctx.lineTo(near.x + nearW + near.w * shift, near.y + 0.5);
      ctx.lineTo(far.x + farW + far.w * shift, far.y);
      ctx.lineTo(far.x - farW + far.w * shift, far.y);
      ctx.fill();
    };
    ctx.fillStyle = light ? "#4c8f5d" : "#458555";
    ctx.fillRect(0, far.y, WIDTH, near.y - far.y + 1);
    band(near.w * 1.1, far.w * 1.1, light ? "#f3f4f1" : "#d21f2b");
    band(near.w, far.w, index % CHECKPOINT_EVERY < 3 && index > 3 ? "#f3f4f1" : light ? "#5d6462" : "#575e5c");
    if (light) for (const lane of [-1 / 3, 1 / 3]) band(near.w * 0.014, far.w * 0.014, "#f3f4f1", lane);
    if (away < 0.6) return;
    ctx.globalAlpha = (away - 0.6) * 1.6;
    ctx.fillStyle = c.card;
    ctx.fillRect(0, far.y, WIDTH, near.y - far.y + 1);
    ctx.globalAlpha = 1;
  }

  /** Draws only the part above `clip`, so a hill in front hides what is behind it. */
  private clipped(ctx: CanvasRenderingContext2D, clip: number, foot: number, paint: () => void) {
    if (foot <= clip) return paint();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WIDTH, clip);
    ctx.clip();
    paint();
    ctx.restore();
  }

  private drawCar(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, paint: string, c: Colours, lean: number, clip: number) {
    if (width < 2 || x < -width || x > WIDTH + width) return;
    this.clipped(ctx, clip, y, () => {
      const u = width / 100;
      const tip = lean * 7 * u;
      roundRect(ctx, x - 48 * u, y - 14 * u, 18 * u, 16 * u, 3 * u, "#111614");
      roundRect(ctx, x + 30 * u, y - 14 * u, 18 * u, 16 * u, 3 * u, "#111614");
      roundRect(ctx, x - 50 * u, y - 36 * u, 100 * u, 28 * u, 7 * u, paint);
      roundRect(ctx, x - 34 * u + tip, y - 56 * u, 68 * u, 26 * u, 9 * u, paint);
      roundRect(ctx, x - 28 * u + tip, y - 52 * u, 56 * u, 16 * u, 5 * u, "#1c2321");
      roundRect(ctx, x - 45 * u, y - 30 * u, 16 * u, 7 * u, 2 * u, c.amber);
      roundRect(ctx, x + 29 * u, y - 30 * u, 16 * u, 7 * u, 2 * u, c.amber);
    });
  }

  private drawScenery(ctx: CanvasRenderingContext2D, c: Colours, x: number, y: number, scale: number, kind: "tree" | "post" | "sign", clip: number) {
    const u = scale * 3000;
    if (u < 0.15 || x < -300 || x > WIDTH + 300) return;
    this.clipped(ctx, clip, y, () => {
      if (kind === "post") roundRect(ctx, x - 12 * u, y - 70 * u, 24 * u, 70 * u, 4 * u, "#f3f4f1");
      if (kind === "sign") {
        roundRect(ctx, x - 14 * u, y - 420 * u, 28 * u, 420 * u, 4 * u, "#59625d");
        roundRect(ctx, x - 130 * u, y - 520 * u, 260 * u, 130 * u, 12 * u, c.blue);
      }
      if (kind !== "tree") return;
      ctx.fillStyle = "#6b5331";
      ctx.fillRect(x - 20 * u, y - 130 * u, 40 * u, 130 * u);
      for (const [size, up] of [[190, 110], [150, 250], [100, 380]]) {
        ctx.fillStyle = "#2c6147";
        ctx.beginPath();
        ctx.moveTo(x - size * u, y - up * u);
        ctx.lineTo(x, y - (up + 210) * u);
        ctx.lineTo(x + size * u, y - up * u);
        ctx.fill();
      }
    });
  }
}

export const config: ArcadeConfig = {
  width: WIDTH,
  height: HEIGHT,
  create: () => new HighwayRacer(),
  buttons: [
    { key: "left", label: "Steer left", sign: "◀", side: "left" },
    { key: "right", label: "Steer right", sign: "▶", side: "left" },
    { key: "down", label: "Brake", sign: "■", side: "right" },
  ],
};
