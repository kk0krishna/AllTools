/** Tower Defence: build and upgrade towers beside a winding road, through twenty-five waves. */
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const TILE = 40;
const COLS = 9;
const ROWS = 12;
const WIDTH = COLS * TILE;
const SHOP = 64;
const HEIGHT = ROWS * TILE + SHOP;
const WAVES = 25;
const START_GOLD = 130;
const START_LIVES = 20;
const TOP_LEVEL = 3;

/** Corners of the road, in tiles. It enters at the top and leaves at the bottom. */
const ROAD = [[1, -1], [1, 2], [7, 2], [7, 5], [2, 5], [2, 8], [6, 8], [6, 12]] as const;

type TowerKind = "arrow" | "cannon" | "frost" | "laser";

const TOWERS: Record<TowerKind, { cost: number; range: number; damage: number; every: number; sign: string; name: string }> = {
  arrow: { cost: 50, range: 100, damage: 8, every: 26, sign: "A", name: "Arrow: fast, one target" },
  cannon: { cost: 80, range: 92, damage: 16, every: 62, sign: "C", name: "Cannon: hits a group" },
  frost: { cost: 70, range: 84, damage: 3, every: 34, sign: "F", name: "Frost: slows enemies" },
  laser: { cost: 160, range: 130, damage: 1.5, every: 1, sign: "L", name: "Laser: burns without pause" },
};
const KINDS = Object.keys(TOWERS) as TowerKind[];

interface Tower {
  kind: TowerKind;
  col: number;
  row: number;
  level: number;
  wait: number;
  angle: number;
  target: Enemy | null;
}

interface Enemy {
  /** Distance walked along the road. */
  along: number;
  x: number;
  y: number;
  life: number;
  full: number;
  speed: number;
  size: number;
  gold: number;
  slow: number;
  look: "walker" | "runner" | "brute" | "boss";
}

interface Bullet {
  x: number;
  y: number;
  target: Enemy;
  kind: TowerKind;
  damage: number;
}

const POINTS = ROAD.map(([x, y]) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }));
const LENGTHS = POINTS.slice(1).map((to, i) => Math.hypot(to.x - POINTS[i].x, to.y - POINTS[i].y));
const ROAD_LENGTH = LENGTHS.reduce((sum, part) => sum + part, 0);

function spotAt(along: number) {
  let left = along;
  for (let i = 0; i < LENGTHS.length; i++) {
    if (left <= LENGTHS[i]) {
      const part = left / LENGTHS[i];
      return { x: POINTS[i].x + (POINTS[i + 1].x - POINTS[i].x) * part, y: POINTS[i].y + (POINTS[i + 1].y - POINTS[i].y) * part };
    }
    left -= LENGTHS[i];
  }
  return POINTS[POINTS.length - 1];
}

const ROAD_TILES = new Set(Array.from({ length: Math.ceil(ROAD_LENGTH / 10) }, (_, i) => spotAt(i * 10)).map(({ x, y }) => `${Math.floor(x / TILE)},${Math.floor(y / TILE)}`));

class TowerDefence implements Sim {
  score = 0;
  over = false;
  result?: string;
  private gold = START_GOLD;
  private lives = START_LIVES;
  private wave = 0;
  private towers: Tower[] = [];
  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private booms: { x: number; y: number; life: number }[] = [];
  private waiting: { at: number; enemy: Enemy }[] = [];
  private time = 0;
  private buying: TowerKind = "arrow";
  private cursor = { col: 4, row: 3 };
  private chosen: Tower | null = null;
  private note = "Tap open ground to build. Press Start when ready";

  stats(): (readonly [string, string | number])[] {
    return [["Gold", this.gold], ["Lives", this.lives], ["Wave", `${this.wave} of ${WAVES}`]];
  }

  private get fighting() {
    return this.waiting.length > 0 || this.enemies.length > 0;
  }

  private cost(tower: Tower) {
    return Math.round(TOWERS[tower.kind].cost * 0.8 * tower.level);
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    if (phase !== "down") return;
    if (y >= ROWS * TILE) return this.shop(Math.floor(x / (WIDTH / 5)));
    this.cursor = { col: Math.min(Math.floor(x / TILE), COLS - 1), row: Math.floor(y / TILE) };
    this.use();
  }

  press(key: Key) {
    const { cursor } = this;
    if (key === "fire") {
      if (cursor.row === ROWS) this.shop(Math.floor((cursor.col / COLS) * 5));
      else this.use();
    }
    if (key === "left") cursor.col = Math.max(cursor.col - (cursor.row === ROWS ? 2 : 1), 0);
    if (key === "right") cursor.col = Math.min(cursor.col + (cursor.row === ROWS ? 2 : 1), COLS - 1);
    if (key === "up") cursor.row = Math.max(cursor.row - 1, 0);
    if (key === "down") cursor.row = Math.min(cursor.row + 1, ROWS);
  }

  /** The last place in the shop starts the next wave; with a tower chosen, the first two upgrade and sell it. */
  private shop(slot: number) {
    if (slot === 4) return this.startWave();
    if (!this.chosen) {
      this.buying = KINDS[slot];
      this.note = `${TOWERS[this.buying].name}, ${TOWERS[this.buying].cost} gold`;
      return;
    }
    const tower = this.chosen;
    if (slot < 2) {
      if (tower.level === TOP_LEVEL) this.note = "Already at the top level";
      else if (this.gold < this.cost(tower)) this.note = `An upgrade costs ${this.cost(tower)} gold`;
      else {
        this.gold -= this.cost(tower);
        tower.level++;
        this.note = `Upgraded to level ${tower.level}`;
      }
    } else {
      this.gold += Math.round(TOWERS[tower.kind].cost * 0.6 * tower.level);
      this.towers = this.towers.filter((other) => other !== tower);
      this.note = "Sold";
      this.chosen = null;
    }
  }

  private use() {
    const { col, row } = this.cursor;
    const here = this.towers.find((tower) => tower.col === col && tower.row === row);
    if (here) {
      this.chosen = this.chosen === here ? null : here;
      this.note = this.chosen ? `${TOWERS[here.kind].name.split(":")[0]}, level ${here.level}` : "";
      return;
    }
    if (this.chosen) {
      this.chosen = null;
      return;
    }
    if (ROAD_TILES.has(`${col},${row}`)) {
      this.note = "You cannot build on the road";
      return;
    }
    const { cost } = TOWERS[this.buying];
    if (this.gold < cost) {
      this.note = `That needs ${cost} gold`;
      return;
    }
    this.gold -= cost;
    this.towers.push({ kind: this.buying, col, row, level: 1, wait: 0, angle: 0, target: null });
    this.note = "";
  }

  private startWave() {
    if (this.fighting || this.wave === WAVES) return;
    this.wave++;
    this.time = 0;
    this.chosen = null;
    this.note = "";
    const { wave } = this;
    const strength = 22 * 1.2 ** (wave - 1);
    const make = (look: Enemy["look"]): Enemy => {
      const { life, speed, size, gold } = { walker: { life: 1, speed: 0.85, size: 10, gold: 6 }, runner: { life: 0.6, speed: 1.6, size: 8, gold: 6 }, brute: { life: 3.2, speed: 0.6, size: 14, gold: 14 }, boss: { life: 16, speed: 0.45, size: 19, gold: 90 } }[look];
      return { along: 0, ...spotAt(0), life: life * strength, full: life * strength, speed, size, gold: gold + Math.floor(wave / 4), slow: 0, look };
    };
    const looks: Enemy["look"][] = Array.from({ length: 7 + wave }, (_, i) => (wave >= 3 && i % 3 === 1 ? "runner" : wave >= 5 && i % 5 === 4 ? "brute" : "walker"));
    if (wave % 5 === 0) looks.push("boss");
    this.waiting = looks.map((look, i) => ({ at: 20 + i * Math.max(42 - wave, 20), enemy: make(look) }));
  }

  step() {
    this.time++;
    for (const next of this.waiting) if (next.at === this.time) this.enemies.push(next.enemy);
    this.waiting = this.waiting.filter((next) => next.at > this.time);
    for (const enemy of this.enemies) {
      enemy.slow = Math.max(enemy.slow - 1, 0);
      enemy.along += enemy.speed * (enemy.slow > 0 ? 0.5 : 1);
      Object.assign(enemy, spotAt(enemy.along));
      if (enemy.along < ROAD_LENGTH) continue;
      enemy.life = 0;
      enemy.gold = 0;
      this.lives -= enemy.look === "boss" ? 5 : 1;
    }
    for (const tower of this.towers) this.shoot(tower);
    this.moveBullets();
    for (const enemy of this.enemies) {
      if (enemy.life > 0) continue;
      this.gold += enemy.gold;
      this.score += enemy.gold * 5;
      if (enemy.gold > 0) this.booms.push({ x: enemy.x, y: enemy.y, life: 12 });
    }
    const before = this.enemies.length;
    this.enemies = this.enemies.filter((enemy) => enemy.life > 0);
    this.booms = this.booms.map((boom) => ({ ...boom, life: boom.life - 1 })).filter((boom) => boom.life > 0);
    if (this.lives <= 0) {
      this.lives = 0;
      this.over = true;
      this.result = `Overrun in wave ${this.wave}. You scored ${this.score}`;
    } else if (before > 0 && !this.fighting) {
      this.gold += 20 + this.wave * 2;
      this.score += 50;
      this.note = `Wave ${this.wave} cleared`;
      if (this.wave < WAVES) return;
      this.over = true;
      this.score += this.lives * 100;
      this.result = `All ${WAVES} waves held. You win with ${this.score} points!`;
    }
  }

  private shoot(tower: Tower) {
    const { range, damage, every } = TOWERS[tower.kind];
    const [x, y] = [(tower.col + 0.5) * TILE, (tower.row + 0.5) * TILE];
    const reach = range + (tower.level - 1) * 14;
    const hits = damage * 1.75 ** (tower.level - 1);
    tower.wait = Math.max(tower.wait - 1, 0);
    // Aim at whoever is nearest to getting through.
    const inRange = this.enemies.filter((enemy) => enemy.life > 0 && Math.hypot(enemy.x - x, enemy.y - y) < reach);
    tower.target = inRange.length > 0 ? inRange.reduce((first, enemy) => (enemy.along > first.along ? enemy : first)) : null;
    if (!tower.target) return;
    tower.angle = Math.atan2(tower.target.y - y, tower.target.x - x);
    if (tower.kind === "laser") {
      tower.target.life -= hits;
      return;
    }
    if (tower.wait > 0) return;
    tower.wait = every;
    this.bullets.push({ x, y, target: tower.target, kind: tower.kind, damage: hits });
  }

  private moveBullets() {
    this.bullets = this.bullets.filter((bullet) => {
      const { target } = bullet;
      const far = Math.hypot(target.x - bullet.x, target.y - bullet.y);
      if (far > 7) {
        const speed = Math.min(6.5, far);
        bullet.x += ((target.x - bullet.x) / far) * speed;
        bullet.y += ((target.y - bullet.y) / far) * speed;
        return true;
      }
      const hit = bullet.kind === "arrow" ? [target] : this.enemies.filter((enemy) => Math.hypot(enemy.x - target.x, enemy.y - target.y) < 34);
      for (const enemy of hit) {
        enemy.life -= bullet.damage;
        if (bullet.kind === "frost") enemy.slow = 80;
      }
      if (bullet.kind === "cannon") this.booms.push({ x: target.x, y: target.y, life: 16 });
      return false;
    });
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        ctx.fillStyle = (row + col) % 2 ? "#4b8f6b" : "#458563";
        ctx.fillRect(col * TILE, row * TILE, TILE, TILE);
      }
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const [width, colour] of [[34, "#8a6543"], [28, "#cbb28a"]] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const { x, y } of POINTS) ctx.lineTo(x, y);
      ctx.stroke();
    }
    const { col, row } = this.cursor;
    if (row < ROWS) {
      ctx.strokeStyle = "rgb(255 255 255 / 0.8)";
      ctx.lineWidth = 2;
      ctx.strokeRect(col * TILE + 2, row * TILE + 2, TILE - 4, TILE - 4);
    }
    if (this.chosen) {
      ctx.fillStyle = "rgb(255 255 255 / 0.18)";
      ctx.beginPath();
      ctx.arc((this.chosen.col + 0.5) * TILE, (this.chosen.row + 0.5) * TILE, TOWERS[this.chosen.kind].range + (this.chosen.level - 1) * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const tower of this.towers) this.drawTower(ctx, c, tower);
    for (const enemy of this.enemies) this.drawEnemy(ctx, c, enemy);
    for (const bullet of this.bullets) circle(ctx, bullet.x, bullet.y, bullet.kind === "cannon" ? 5 : 3, bullet.kind === "frost" ? "#bfe3ff" : "#111614");
    for (const boom of this.booms) {
      ctx.globalAlpha = boom.life / 16;
      circle(ctx, boom.x, boom.y, 26 - boom.life, c.amber);
      ctx.globalAlpha = 1;
    }
    this.drawShop(ctx, c);
  }

  private paintOf(c: Colours, kind: TowerKind) {
    return { arrow: c.amber, cannon: "#59625d", frost: c.blue, laser: c.red }[kind];
  }

  private drawTower(ctx: CanvasRenderingContext2D, c: Colours, { kind, col, row, level, angle, target }: Tower) {
    const [x, y] = [(col + 0.5) * TILE, (row + 0.5) * TILE];
    if (kind === "laser" && target) {
      ctx.strokeStyle = c.red;
      ctx.lineWidth = 1 + level;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
    }
    roundRect(ctx, x - 15, y - 15, 30, 30, 7, "#232a27");
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    roundRect(ctx, 0, -4, 18, 8, 3, "#e5e9e6");
    ctx.restore();
    circle(ctx, x, y, 10, this.paintOf(c, kind));
    for (let i = 0; i < level; i++) circle(ctx, x - 8 + i * 8, y + 12, 2, "#ffffff");
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, c: Colours, { x, y, size, life, full, slow, look }: Enemy) {
    circle(ctx, x, y + 2, size, "rgb(0 0 0 / 0.25)");
    circle(ctx, x, y, size, slow > 0 ? "#7db7e8" : { walker: "#7d1f2b", runner: "#c27c0e", brute: "#3a2a5c", boss: "#111614" }[look]);
    circle(ctx, x - size * 0.35, y - size * 0.15, size * 0.22, "#ffffff");
    circle(ctx, x + size * 0.35, y - size * 0.15, size * 0.22, "#ffffff");
    if (life === full) return;
    roundRect(ctx, x - 12, y - size - 8, 24, 4, 2, "rgb(0 0 0 / 0.5)");
    roundRect(ctx, x - 12, y - size - 8, 24 * Math.max(life / full, 0), 4, 2, c.green);
  }

  private drawShop(ctx: CanvasRenderingContext2D, c: Colours) {
    const top = ROWS * TILE;
    ctx.fillStyle = c.card;
    ctx.fillRect(0, top, WIDTH, SHOP);
    const wide = WIDTH / 5;
    const slot = (at: number, title: string, sub: string, paint: string, active: boolean, span = 1) => {
      const on = this.cursor.row === ROWS && Math.floor((this.cursor.col / COLS) * 5) === at;
      roundRect(ctx, at * wide + 3, top + 18, wide * span - 6, SHOP - 22, 7, active ? c.ink : c.line);
      if (on) {
        ctx.strokeStyle = c.red;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.textAlign = "center";
      ctx.fillStyle = active ? c.paper : c.ink;
      ctx.font = "700 12px sans-serif";
      ctx.fillText(title, at * wide + (wide * span) / 2 + (paint ? 8 : 0), top + 36);
      ctx.font = "600 11px sans-serif";
      ctx.fillText(sub, at * wide + (wide * span) / 2, top + 52);
      if (paint) circle(ctx, at * wide + 13, top + 32, 4.5, paint);
    };
    ctx.fillStyle = c.muted;
    ctx.font = "600 11.5px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(this.note, 6, top + 13);
    if (this.chosen) {
      const full = this.chosen.level === TOP_LEVEL;
      slot(0, "Upgrade", full ? "top level" : `${this.cost(this.chosen)} gold`, "", !full && this.gold >= this.cost(this.chosen), 2);
      slot(2, "Sell", `+${Math.round(TOWERS[this.chosen.kind].cost * 0.6 * this.chosen.level)} gold`, "", false, 2);
    } else KINDS.forEach((kind, at) => slot(at, { arrow: "Arrow", cannon: "Cannon", frost: "Frost", laser: "Laser" }[kind], String(TOWERS[kind].cost), this.paintOf(c, kind), this.buying === kind));
    slot(4, this.fighting ? "Wave" : "Start", this.fighting ? String(this.wave) : `wave ${this.wave + 1}`, "", !this.fighting);
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new TowerDefence() };
