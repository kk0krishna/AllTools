/** Sky Hopper, adapted from the CC0 "Basic Doodle Jump" by Steven Lambert (see SOURCES in ../metadata.ts). */
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 340;
const HEIGHT = 480;
const LEDGE_W = 62;
const LEDGE_H = 12;
const FLOOR = HEIGHT - 50;
const GRAVITY = 0.33;
const DRAG = 0.3;
const BOUNCE = -12;
const RUN = 4.5;
const HOPPER = { w: 30, h: 34 };
/** A bounce rises about 218 pixels, so every gap stays well inside it. */
const WIDEST_GAP = 165;

const between = (min: number, max: number) => Math.random() * (max - min) + min;

class SkyHopper implements Sim {
  score = 0;
  over = false;
  private climbed = 0;
  private gap = 45;
  private ledges = [{ x: WIDTH / 2 - LEDGE_W / 2, y: FLOOR }];
  private hopper = { x: WIDTH / 2 - HOPPER.w / 2, y: FLOOR - HOPPER.h, dx: 0, dy: BOUNCE };
  private steer = 0;

  constructor() {
    this.addLedges();
  }

  private addLedges() {
    while (this.ledges.at(-1)!.y > 0) {
      this.gap = Math.min(this.gap + 0.6, WIDEST_GAP);
      this.ledges.push({ x: between(10, WIDTH - 10 - LEDGE_W), y: this.ledges.at(-1)!.y - between(this.gap * 0.75, this.gap) });
    }
  }

  pointer(x: number, _y: number, phase: "down" | "move" | "up") {
    if (phase === "down") this.steer = x < WIDTH / 2 ? -1 : 1;
    else if (phase === "up") this.steer = 0;
    else if (this.steer !== 0) this.steer = x < WIDTH / 2 ? -1 : 1;
  }

  step(held: ReadonlySet<Key>) {
    const { hopper } = this;
    const way = this.steer || (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
    if (way !== 0) hopper.dx = way * RUN;
    else hopper.dx = Math.sign(hopper.dx) * Math.max(Math.abs(hopper.dx) - DRAG, 0);
    hopper.x += hopper.dx;
    if (hopper.x + HOPPER.w < 0) hopper.x = WIDTH;
    else if (hopper.x > WIDTH) hopper.x = -HOPPER.w;

    const feetBefore = hopper.y + HOPPER.h;
    hopper.dy += GRAVITY;
    // In the upper half the world moves down instead of the hopper going up.
    if (hopper.y < HEIGHT / 2 && hopper.dy < 0) {
      this.ledges.forEach((ledge) => (ledge.y -= hopper.dy));
      this.climbed -= hopper.dy;
      this.addLedges();
    } else {
      hopper.y += hopper.dy;
    }
    this.score = Math.floor(this.climbed / 10);
    const landed = this.ledges.find(
      (ledge) => hopper.dy > 0 && feetBefore <= ledge.y + 0.01 && hopper.y + HOPPER.h >= ledge.y && hopper.x < ledge.x + LEDGE_W && hopper.x + HOPPER.w > ledge.x,
    );
    if (landed) {
      hopper.y = landed.y - HOPPER.h;
      hopper.dy = BOUNCE;
    }
    this.ledges = this.ledges.filter((ledge) => ledge.y < HEIGHT);
    this.over = hopper.y > HEIGHT;
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    this.ledges.forEach((ledge) => roundRect(ctx, ledge.x, ledge.y, LEDGE_W, LEDGE_H, 6, c.green));
    const { x, y, dx } = this.hopper;
    roundRect(ctx, x, y, HOPPER.w, HOPPER.h - 4, 12, c.amber);
    ctx.fillStyle = c.ink;
    ctx.fillRect(x + 6, y + HOPPER.h - 5, 5, 5);
    ctx.fillRect(x + HOPPER.w - 11, y + HOPPER.h - 5, 5, 5);
    const look = Math.sign(dx) * 3;
    circle(ctx, x + 10 + look, y + 11, 2.5, "#111614");
    circle(ctx, x + 20 + look, y + 11, 2.5, "#111614");
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new SkyHopper() };
