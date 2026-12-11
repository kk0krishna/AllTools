/** Artillery Duel: two tanks, wind, and hills that lose a bite with every shell. */
import type { Mode } from "../kit";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const WIDTH = 680;
const HEIGHT = 400;
const GRAVITY = 0.09;
const TOP_POWER = 10.5;
const BLAST = 34;
const DAMAGE = 55;
const PULL = 130;
const THINK_STEPS = 50;

interface Tank {
  x: number;
  y: number;
  /** Barrel angle above the ground, 0 to 180 degrees from the right. */
  angle: number;
  power: number;
  health: number;
}

interface Shell {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

class ArtilleryDuel implements Sim {
  score = 0;
  over = false;
  result?: string;
  private ground: number[] = [];
  private tanks: [Tank, Tank];
  private turn: 0 | 1 = 0;
  private wind = 0;
  private shell: Shell | null = null;
  private trail: { x: number; y: number }[] = [];
  private blast: { x: number; y: number; r: number } | null = null;
  private thinking = 0;
  private drag = false;

  private readonly mode: Mode;
  constructor(mode: Mode) {
    this.mode = mode;
    const waves = [0, 1, 2].map((i) => ({ high: 46 / (i + 1), long: 60 + Math.random() * 90, shift: Math.random() * 9 }));
    this.ground = Array.from({ length: WIDTH }, (_, x) => HEIGHT - 110 + waves.reduce((sum, { high, long, shift }) => sum + Math.sin(x / long + shift) * high, 0));
    const place = (x: number, angle: number): Tank => {
      // Level the ground a little so neither tank starts on a cliff.
      const level = this.ground[x];
      for (let at = x - 18; at <= x + 18; at++) this.ground[at] = level;
      return { x, y: level, angle, power: 0.6, health: 100 };
    };
    this.tanks = [place(60 + Math.floor(Math.random() * 60), 50), place(WIDTH - 60 - Math.floor(Math.random() * 60), 130)];
    this.newWind();
  }

  private newWind() {
    this.wind = Math.round((Math.random() * 2 - 1) * 10) / 10;
  }

  private get names() {
    return this.mode === "computer" ? ["You", "Computer"] : ["Player 1", "Player 2"];
  }

  stats(): (readonly [string, string | number])[] {
    const { angle, power } = this.tanks[this.turn];
    const wind = this.wind === 0 ? "none" : `${this.wind < 0 ? "←" : "→"} ${Math.abs(this.wind * 10).toFixed(0)}`;
    return [["Turn", this.names[this.turn]], ["Angle", `${Math.round(angle)}°`], ["Power", Math.round(power * 100)], ["Wind", wind]];
  }

  private get canAim() {
    return !this.shell && !this.blast && !(this.mode === "computer" && this.turn === 1);
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    if (!this.canAim) return;
    if (phase === "down") this.drag = true;
    if (!this.drag) return;
    const tank = this.tanks[this.turn];
    const [dx, dy] = [x - tank.x, tank.y - 12 - y];
    // Point where the shell should go. The distance from the tank sets the power.
    tank.angle = Math.min(Math.max((Math.atan2(Math.max(dy, 0), dx) * 180) / Math.PI, 3), 177);
    tank.power = Math.min(Math.max(Math.hypot(dx, dy) / PULL / 1.6, 0.15), 1);
    if (phase !== "up") return;
    this.drag = false;
    this.fire();
  }

  press(key: Key) {
    if (key === "fire" && this.canAim) this.fire();
  }

  private launch({ x, y, angle, power }: Tank): Shell {
    const turn = (angle * Math.PI) / 180;
    return { x: x + Math.cos(turn) * 22, y: y - 12 - Math.sin(turn) * 22, dx: Math.cos(turn) * power * TOP_POWER, dy: -Math.sin(turn) * power * TOP_POWER };
  }

  private fire() {
    this.shell = this.launch(this.tanks[this.turn]);
    this.trail = [];
  }

  /** One step of flight, shared by the real shell and the computer's practice shots. */
  private fly(shell: Shell): Shell {
    const dy = shell.dy + GRAVITY;
    const dx = shell.dx + this.wind * 0.012;
    return { x: shell.x + dx, y: shell.y + dy, dx, dy };
  }

  private lands({ x, y }: Shell): boolean {
    if (x < 0 || x >= WIDTH) return false;
    return y >= this.ground[Math.floor(x)] || this.tanks.some((tank) => Math.hypot(tank.x - x, tank.y - 8 - y) < 15);
  }

  step(held: ReadonlySet<Key>) {
    if (this.blast) {
      this.blast.r += 2.2;
      if (this.blast.r > BLAST + 6) this.endTurn();
      return;
    }
    if (this.shell) {
      this.shell = this.fly(this.shell);
      this.trail.push({ x: this.shell.x, y: this.shell.y });
      if (this.lands(this.shell)) this.explode(this.shell.x, this.shell.y);
      else if (this.shell.x < -60 || this.shell.x > WIDTH + 60 || this.shell.y > HEIGHT) this.endTurn();
      return;
    }
    if (this.mode === "computer" && this.turn === 1) {
      this.thinking++;
      if (this.thinking === 1) this.aim();
      if (this.thinking > THINK_STEPS) this.fire();
      return;
    }
    const tank = this.tanks[this.turn];
    tank.angle = Math.min(Math.max(tank.angle + ((held.has("left") ? 1 : 0) - (held.has("right") ? 1 : 0)) * 0.6, 3), 177);
    tank.power = Math.min(Math.max(tank.power + ((held.has("up") ? 1 : 0) - (held.has("down") ? 1 : 0)) * 0.006, 0.15), 1);
  }

  /** Tries many shots in its head, keeps the nearest, and then misses by a little on purpose. */
  private aim() {
    const tank = this.tanks[1];
    let best = { miss: Infinity, angle: 130, power: 0.6 };
    for (let angle = 95; angle <= 170; angle += 3) {
      for (let power = 0.35; power <= 1; power += 0.05) {
        let shell = this.launch({ ...tank, angle, power });
        for (let i = 0; i < 400 && !this.lands(shell) && shell.y < HEIGHT && shell.x > -60; i++) shell = this.fly(shell);
        const miss = Math.hypot(shell.x - this.tanks[0].x, shell.y - this.tanks[0].y);
        if (miss < best.miss) best = { miss, angle, power };
      }
    }
    tank.angle = best.angle + (Math.random() - 0.5) * 7;
    tank.power = best.power + (Math.random() - 0.5) * 0.05;
  }

  private explode(x: number, y: number) {
    this.shell = null;
    this.blast = { x, y, r: 4 };
    for (let at = Math.max(Math.ceil(x - BLAST), 0); at <= Math.min(x + BLAST, WIDTH - 1); at++) {
      const deep = Math.sqrt(BLAST ** 2 - (at - x) ** 2);
      // Only ground under the top of the blast is blown away; what hung above falls in.
      const [top, bottom] = [y - deep, y + deep];
      if (this.ground[at] < bottom) this.ground[at] = Math.min(this.ground[at] + (bottom - Math.max(this.ground[at], top)), HEIGHT - 8);
    }
    this.tanks.forEach((tank, who) => {
      const away = Math.hypot(tank.x - x, tank.y - 8 - y);
      const hurt = Math.round(Math.max(1 - away / (BLAST + 20), 0) * DAMAGE * (away < 16 ? 1.4 : 1));
      tank.health = Math.max(tank.health - hurt, 0);
      if (who === 1 && this.turn === 0) this.score += hurt;
      const floor = this.ground[tank.x];
      const fall = floor - tank.y;
      if (fall > 12) tank.health = Math.max(tank.health - Math.round(fall / 4), 0);
      tank.y = floor;
    });
  }

  private endTurn() {
    this.blast = null;
    this.shell = null;
    this.thinking = 0;
    const alive = this.tanks.map((tank) => tank.health > 0);
    if (alive.every(Boolean)) {
      this.turn = this.turn === 0 ? 1 : 0;
      this.newWind();
      return;
    }
    this.over = true;
    if (!alive[0] && !alive[1]) this.result = "Both tanks are gone. It's a draw";
    else if (this.mode === "computer") this.result = alive[0] ? `You win with ${this.tanks[0].health} health left!` : "The computer wins";
    else this.result = `Player ${alive[0] ? 1 : 2} wins!`;
    if (this.mode === "computer" && alive[0]) this.score += this.tanks[0].health * 2;
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, c.blue);
    sky.addColorStop(1, c.amber);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.green;
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT);
    this.ground.forEach((y, x) => ctx.lineTo(x, y));
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.fill();
    this.trail.forEach((spot, i) => i % 4 === 0 && circle(ctx, spot.x, spot.y, 1.6, c.muted));
    this.tanks.forEach((tank, who) => this.drawTank(ctx, c, tank, who));
    if (this.canAim) {
      let shell = this.launch(this.tanks[this.turn]);
      for (let i = 1; i < 26; i++) {
        shell = this.fly(shell);
        if (i % 5 === 0) circle(ctx, shell.x, shell.y, 2.2, c.ink);
      }
    }
    if (this.shell) circle(ctx, this.shell.x, this.shell.y, 4.5, c.ink);
    if (this.blast) {
      circle(ctx, this.blast.x, this.blast.y, this.blast.r, c.amber);
      circle(ctx, this.blast.x, this.blast.y, this.blast.r * 0.6, c.red);
    }
  }

  private drawTank(ctx: CanvasRenderingContext2D, c: Colours, { x, y, angle, health }: Tank, who: number) {
    if (health === 0) {
      circle(ctx, x, y - 4, 9, c.muted);
      return;
    }
    const paint = who === 0 ? c.red : c.blue;
    const turn = (angle * Math.PI) / 180;
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x + Math.cos(turn) * 22, y - 12 - Math.sin(turn) * 22);
    ctx.stroke();
    circle(ctx, x, y - 12, 8, paint);
    roundRect(ctx, x - 16, y - 12, 32, 9, 4, paint);
    roundRect(ctx, x - 18, y - 6, 36, 8, 4, c.ink);
    roundRect(ctx, x - 22, y - 46, 44, 6, 3, c.line);
    roundRect(ctx, x - 22, y - 46, 44 * (health / 100), 6, 3, health > 50 ? c.green : health > 25 ? c.amber : c.red);
    if (who !== this.turn || this.over) return;
    ctx.fillStyle = c.ink;
    ctx.beginPath();
    for (const [dx, dy] of [[-6, -60], [6, -60], [0, -52]]) ctx.lineTo(x + dx, y + dy);
    ctx.fill();
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: (mode) => new ArtilleryDuel(mode), twoPlayers: true };
