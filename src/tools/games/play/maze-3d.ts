/** Maze Escape 3D: a first-person maze drawn by casting one ray for every column of the screen. */
import { pick } from "../logic/random";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 480;
const HEIGHT = 300;
const COLUMN = 2;
const FIELD_OF_VIEW = Math.PI / 3;
const WALK = 0.045;
const TURN = 0.045;
const ROOM = 0.22;
const CRYSTALS = 3;
const START_SECONDS = 90;
const CRYSTAL_SECONDS = 15;

interface Thing {
  x: number;
  y: number;
  kind: "crystal" | "exit";
}

/** Carves a maze by walking to unvisited rooms two squares away. True is a wall. */
function carve(size: number): boolean[][] {
  const walls = Array.from({ length: size }, () => Array<boolean>(size).fill(true));
  const path = [[1, 1]];
  walls[1][1] = false;
  while (path.length > 0) {
    const [x, y] = path[path.length - 1];
    const next = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => walls[y + dy]?.[x + dx] && x + dx > 0 && x + dx < size - 1 && y + dy > 0 && y + dy < size - 1);
    if (next.length === 0) {
      path.pop();
      continue;
    }
    const [dx, dy] = pick(next);
    walls[y + dy / 2][x + dx / 2] = false;
    walls[y + dy][x + dx] = false;
    path.push([x + dx, y + dy]);
  }
  // A few extra openings make loops, so there is more than one way round.
  for (let i = 0; i < size; i++) {
    const x = 1 + Math.floor(Math.random() * (size - 2));
    const y = 1 + Math.floor(Math.random() * (size - 2));
    if ((x + y) % 2 === 1) walls[y][x] = false;
  }
  return walls;
}

class MazeEscape implements Sim {
  score = 0;
  over = false;
  result?: string;
  private level = 1;
  private seconds = START_SECONDS;
  private walls: boolean[][] = [];
  private things: Thing[] = [];
  private seen = new Set<string>();
  private me = { x: 1.5, y: 1.5, angle: 0 };
  private time = 0;
  private drag: { x: number; y: number; turn: number; go: number } | null = null;

  constructor() {
    this.build();
  }

  private build() {
    const size = 9 + this.level * 2;
    this.walls = carve(size);
    this.seen.clear();
    this.me = { x: 1.5, y: 1.5, angle: this.walls[1][2] ? Math.PI / 2 : 0 };
    const rooms: { x: number; y: number }[] = [];
    for (let y = 1; y < size; y += 2) for (let x = 1; x < size; x += 2) if (x + y > 4) rooms.push({ x: x + 0.5, y: y + 0.5 });
    const spots = rooms.sort(() => Math.random() - 0.5).slice(0, CRYSTALS);
    this.things = [...spots.map((spot) => ({ ...spot, kind: "crystal" as const })), { x: size - 1.5, y: size - 1.5, kind: "exit" }];
  }

  private get crystals() {
    return this.things.filter((thing) => thing.kind === "crystal").length;
  }

  stats(): (readonly [string, string | number])[] {
    return [["Time", Math.ceil(Math.max(this.seconds, 0))], ["Crystals left", this.crystals], ["Maze", this.level]];
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    if (phase === "up") this.drag = null;
    else if (phase === "down") this.drag = { x, y, turn: 0, go: 0 };
    // Dragging works like a stick: sideways turns, up walks.
    else if (this.drag) this.drag = { ...this.drag, turn: Math.min(Math.max((x - this.drag.x) / 60, -1), 1), go: Math.min(Math.max((this.drag.y - y) / 50, -1), 1) };
  }

  private open(x: number, y: number) {
    return !this.walls[Math.floor(y)]?.[Math.floor(x)];
  }

  step(held: ReadonlySet<Key>) {
    this.time++;
    const turn = (this.drag?.turn ?? 0) + (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
    const go = (this.drag?.go ?? 0) + (held.has("up") ? 1 : 0) - (held.has("down") ? 1 : 0);
    const { me } = this;
    me.angle += turn * TURN;
    const dx = Math.cos(me.angle) * go * WALK;
    const dy = Math.sin(me.angle) * go * WALK;
    // Each direction is checked by itself, so you slide along a wall instead of sticking to it.
    if (this.open(me.x + dx + Math.sign(dx) * ROOM, me.y)) me.x += dx;
    if (this.open(me.x, me.y + dy + Math.sign(dy) * ROOM)) me.y += dy;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) this.seen.add(`${Math.floor(me.x) + x},${Math.floor(me.y) + y}`);

    this.things = this.things.filter((thing) => {
      if (thing.kind !== "crystal" || Math.hypot(thing.x - me.x, thing.y - me.y) > 0.5) return true;
      this.score += 100;
      this.seconds += CRYSTAL_SECONDS;
      return false;
    });
    const exit = this.things.find((thing) => thing.kind === "exit")!;
    if (this.crystals === 0 && Math.hypot(exit.x - me.x, exit.y - me.y) < 0.5) {
      this.score += 300 + Math.floor(this.seconds) * 5;
      this.level++;
      this.seconds += 45;
      this.build();
    }
    this.seconds -= 1 / 60;
    if (this.seconds > 0) return;
    this.over = true;
    this.result = `Out of time in maze ${this.level}. You scored ${this.score}`;
  }

  /** Distance to the first wall along a ray, which side was hit and where, stepping from square to square. */
  private cast(angle: number) {
    const { x, y } = this.me;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    let [col, row] = [Math.floor(x), Math.floor(y)];
    const [stepX, stepY] = [Math.sign(cos) || 1, Math.sign(sin) || 1];
    const [gapX, gapY] = [Math.abs(1 / cos), Math.abs(1 / sin)];
    let sideX = (cos < 0 ? x - col : col + 1 - x) * gapX;
    let sideY = (sin < 0 ? y - row : row + 1 - y) * gapY;
    for (;;) {
      const across = sideX < sideY;
      const far = across ? sideX : sideY;
      if (across) {
        sideX += gapX;
        col += stepX;
      } else {
        sideY += gapY;
        row += stepY;
      }
      if (this.walls[row]?.[col] ?? true) return { far, across, along: (across ? y + sin * far : x + cos * far) % 1 };
    }
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    const floor = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    for (const [at, colour] of [[0, c.blue], [0.5, "#10151c"], [0.5, "#14110c"], [1, "#6b5331"]] as const) floor.addColorStop(at, colour);
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const { me } = this;
    const depths: number[] = [];
    for (let x = 0; x < WIDTH; x += COLUMN) {
      const turn = Math.atan((x / WIDTH - 0.5) * 2 * Math.tan(FIELD_OF_VIEW / 2));
      const { far, across, along } = this.cast(me.angle + turn);
      const depth = far * Math.cos(turn);
      depths.push(depth);
      const height = HEIGHT / depth;
      const top = (HEIGHT - height) / 2;
      const shade = Math.max(1 - depth / 9, 0.1) * (across ? 1 : 0.78);
      const mortar = along < 0.03 || along > 0.97;
      ctx.fillStyle = `rgb(${[178, 108, 78].map((part) => Math.round(part * shade * (mortar ? 0.5 : 1))).join(" ")})`;
      ctx.fillRect(x, top, COLUMN, height);
      // Courses of bricks, only where they are near enough to see.
      if (depth > 5) continue;
      ctx.fillStyle = `rgb(20 12 8 / ${0.5 * shade})`;
      for (let course = 1; course < 6; course++) ctx.fillRect(x, top + (height * course) / 6, COLUMN, Math.max(height / 90, 1));
    }
    this.drawThings(ctx, c, depths);
    this.drawMap(ctx, c);
  }

  private drawThings(ctx: CanvasRenderingContext2D, c: Colours, depths: number[]) {
    const { me } = this;
    const ordered = this.things.map((thing) => ({ ...thing, far: Math.hypot(thing.x - me.x, thing.y - me.y) })).sort((a, b) => b.far - a.far);
    for (const thing of ordered) {
      const turn = Math.atan2(thing.y - me.y, thing.x - me.x) - me.angle;
      const side = Math.atan2(Math.sin(turn), Math.cos(turn));
      const depth = thing.far * Math.cos(side);
      if (Math.abs(side) > FIELD_OF_VIEW / 1.6 || depth < 0.15) continue;
      const x = WIDTH / 2 + (Math.tan(side) / Math.tan(FIELD_OF_VIEW / 2)) * (WIDTH / 2);
      const size = HEIGHT / depth;
      const width = size * (thing.kind === "exit" ? 0.5 : 0.22);
      ctx.save();
      ctx.beginPath();
      // Only the columns where no wall stands in front.
      for (let at = Math.max(Math.floor((x - width) / COLUMN), 0); at <= Math.min((x + width) / COLUMN, depths.length - 1); at++) if (depths[at] > depth) ctx.rect(at * COLUMN, 0, COLUMN, HEIGHT);
      ctx.clip();
      if (thing.kind === "exit") {
        const ready = this.crystals === 0;
        roundRect(ctx, x - width / 2, HEIGHT / 2 - size * 0.35, width, size * 0.85, width * 0.12, ready ? c.green : "#59625d");
        circle(ctx, x + width * 0.3, HEIGHT / 2 + size * 0.1, width * 0.06, ready ? c.amber : "#111614");
      } else {
        const y = HEIGHT / 2 + size * 0.12 + Math.sin(this.time / 18) * size * 0.03;
        ctx.fillStyle = c.amber;
        ctx.beginPath();
        for (const [dx, dy] of [[0, -1.5], [0.8, 0], [0, 1.5], [-0.8, 0]]) ctx.lineTo(x + dx * width * 0.5, y + dy * width * 0.5);
        ctx.fill();
        ctx.fillStyle = "rgb(255 255 255 / 0.55)";
        ctx.beginPath();
        for (const [dx, dy] of [[0, -1.5], [0.2, 0], [-0.8, 0]]) ctx.lineTo(x + dx * width * 0.5, y + dy * width * 0.5);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawMap(ctx: CanvasRenderingContext2D, c: Colours) {
    const size = this.walls.length;
    const cell = Math.min(96 / size, 7);
    const left = WIDTH - size * cell - 8;
    roundRect(ctx, left - 3, 5, size * cell + 6, size * cell + 6, 4, "rgb(0 0 0 / 0.55)");
    for (const key of this.seen) {
      const [x, y] = key.split(",").map(Number);
      if (this.walls[y]?.[x] === undefined) continue;
      ctx.fillStyle = this.walls[y][x] ? "#8f7146" : "rgb(255 255 255 / 0.22)";
      ctx.fillRect(left + x * cell, 8 + y * cell, cell, cell);
    }
    for (const thing of this.things) if (this.seen.has(`${Math.floor(thing.x)},${Math.floor(thing.y)}`)) circle(ctx, left + thing.x * cell, 8 + thing.y * cell, cell / 2.4, thing.kind === "exit" ? c.green : c.amber);
    const { x, y, angle } = this.me;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    for (const turn of [0, 2.5, -2.5]) ctx.lineTo(left + x * cell + Math.cos(angle + turn) * cell * 0.9, 8 + y * cell + Math.sin(angle + turn) * cell * 0.9);
    ctx.fill();
  }
}

export const config: ArcadeConfig = {
  width: WIDTH,
  height: HEIGHT,
  create: () => new MazeEscape(),
  buttons: [
    { key: "left", label: "Turn left", sign: "⟲", side: "left" },
    { key: "right", label: "Turn right", sign: "⟳", side: "left" },
    { key: "down", label: "Back", sign: "▼", side: "right" },
    { key: "up", label: "Forward", sign: "▲", side: "right" },
  ],
};
