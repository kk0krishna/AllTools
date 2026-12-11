/** Dungeon Crawl: a turn-based dungeon of eight floors. Maps, sight and paths come from rot.js. */
import * as ROT from "rot-js";
import { pick, randomInt, shuffle } from "../logic/random";
import { circle, roundRect, type ArcadeConfig, type Colours, type Key, type Sim } from "./arcade";

const TILE = 30;
const VIEW = { cols: 13, rows: 13 };
const LOG = 46;
const WIDTH = VIEW.cols * TILE;
const HEIGHT = VIEW.rows * TILE + LOG;
const MAP = { w: 44, h: 32 };
const DEEPEST = 8;
const SIGHT = 7;
const WALK_EVERY = 6;

type MonsterKind = "rat" | "bat" | "goblin" | "skeleton" | "ogre" | "wraith" | "dragon";

const MONSTERS: Record<MonsterKind, { life: number; hit: number; xp: number; from: number; to: number; paint: string; quick?: boolean }> = {
  rat: { life: 5, hit: 2, xp: 3, from: 1, to: 3, paint: "#9a8f80" },
  bat: { life: 4, hit: 2, xp: 4, from: 1, to: 5, paint: "#7a5bb5", quick: true },
  goblin: { life: 10, hit: 4, xp: 8, from: 2, to: 6, paint: "#5f9a4a" },
  skeleton: { life: 15, hit: 5, xp: 13, from: 3, to: 7, paint: "#e5e0d2" },
  ogre: { life: 28, hit: 9, xp: 25, from: 5, to: 8, paint: "#b8763a" },
  wraith: { life: 20, hit: 8, xp: 30, from: 6, to: 8, paint: "#7db7e8", quick: true },
  dragon: { life: 90, hit: 14, xp: 200, from: 99, to: 99, paint: "#c4161c" },
};

type ItemKind = "potion" | "gold" | "sword" | "shield" | "scroll" | "crown";

interface Monster {
  kind: MonsterKind;
  x: number;
  y: number;
  life: number;
  awake: boolean;
}

interface Item {
  kind: ItemKind;
  x: number;
  y: number;
}

const keyOf = (x: number, y: number) => `${x},${y}`;
const STEPS: Partial<Record<Key, readonly [number, number]>> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

class Dungeon implements Sim {
  score = 0;
  over = false;
  result?: string;
  private floor = 1;
  private open = new Set<string>();
  private seen = new Set<string>();
  private lit = new Set<string>();
  private stairs = { x: 0, y: 0 };
  private me = { x: 0, y: 0, life: 30, full: 30, attack: 4, armour: 0, level: 1, xp: 0, potions: 1 };
  private monsters: Monster[] = [];
  private items: Item[] = [];
  private log = ["You enter the dungeon. Find the crown on floor 8."];
  private path: [number, number][] = [];
  private wait = 0;
  private flashes: { x: number; y: number; text: string; life: number; good: boolean }[] = [];

  constructor() {
    this.dig();
  }

  stats(): (readonly [string, string | number])[] {
    const { me } = this;
    return [["Life", `${Math.max(me.life, 0)}/${me.full}`], ["Floor", this.floor], ["Level", me.level], ["Attack", me.attack], ["Armour", me.armour]];
  }

  private say(text: string) {
    this.log = [...this.log, text].slice(-2);
  }

  private dig() {
    this.open.clear();
    this.seen.clear();
    this.path = [];
    const digger = new ROT.Map.Digger(MAP.w, MAP.h, { dugPercentage: 0.32, roomWidth: [3, 8], roomHeight: [3, 6] });
    digger.create((x, y, wall) => {
      if (wall === 0) this.open.add(keyOf(x, y));
    });
    const rooms = shuffle(digger.getRooms());
    const [startX, startY] = rooms[0].getCenter();
    Object.assign(this.me, { x: startX, y: startY });
    const taken = new Set([keyOf(startX, startY)]);
    const spotIn = (room: (typeof rooms)[number]) => {
      for (let i = 0; i < 40; i++) {
        const x = room.getLeft() + randomInt(room.getRight() - room.getLeft() + 1);
        const y = room.getTop() + randomInt(room.getBottom() - room.getTop() + 1);
        if (taken.has(keyOf(x, y)) || !this.open.has(keyOf(x, y))) continue;
        taken.add(keyOf(x, y));
        return { x, y };
      }
      return null;
    };
    // The way down is in the room furthest from where you arrive.
    const others = rooms.slice(1).sort((a, b) => Math.hypot(b.getCenter()[0] - startX, b.getCenter()[1] - startY) - Math.hypot(a.getCenter()[0] - startX, a.getCenter()[1] - startY));
    this.stairs = spotIn(others[0]) ?? { x: startX, y: startY };
    this.items = [];
    this.monsters = [];
    const put = (kind: ItemKind, count: number) => {
      for (let i = 0; i < count; i++) {
        const spot = spotIn(pick(others));
        if (spot) this.items.push({ kind, ...spot });
      }
    };
    put("gold", 4 + randomInt(3));
    put("potion", 2 + (Math.random() < 0.5 ? 1 : 0));
    put("scroll", Math.random() < 0.5 ? 1 : 0);
    put(this.floor % 2 ? "sword" : "shield", 1);
    const able = (Object.keys(MONSTERS) as MonsterKind[]).filter((kind) => MONSTERS[kind].from <= this.floor && MONSTERS[kind].to >= this.floor);
    for (let i = 0; i < 5 + this.floor; i++) {
      const spot = spotIn(pick(others));
      if (!spot) continue;
      const kind = pick(able);
      this.monsters.push({ kind, ...spot, life: MONSTERS[kind].life + this.floor, awake: false });
    }
    if (this.floor === DEEPEST) {
      this.items.push({ kind: "crown", ...this.stairs });
      const guard = spotIn(others[0]);
      if (guard) this.monsters.push({ kind: "dragon", ...guard, life: MONSTERS.dragon.life, awake: false });
    }
    this.look();
  }

  private look() {
    this.lit.clear();
    const sight = new ROT.FOV.PreciseShadowcasting((x, y) => this.open.has(keyOf(x, y)));
    sight.compute(this.me.x, this.me.y, SIGHT, (x, y) => {
      this.lit.add(keyOf(x, y));
      this.seen.add(keyOf(x, y));
    });
    for (const monster of this.monsters) if (this.lit.has(keyOf(monster.x, monster.y))) monster.awake = true;
  }

  press(key: Key) {
    this.path = [];
    const way = STEPS[key];
    if (way) this.act(way[0], way[1]);
    else if (key === "fire") this.drink();
  }

  pointer(x: number, y: number, phase: "down" | "move" | "up") {
    if (phase !== "down") return;
    if (y > VIEW.rows * TILE) return this.drink();
    const [left, top] = this.corner();
    const [toX, toY] = [Math.floor(x / TILE + left), Math.floor(y / TILE + top)];
    if (toX === this.me.x && toY === this.me.y) return this.act(0, 0);
    if (!this.seen.has(keyOf(toX, toY)) || !this.open.has(keyOf(toX, toY))) return;
    // Tap a place you have seen and walk there, stopping when something wakes.
    const route: [number, number][] = [];
    new ROT.Path.AStar(toX, toY, (px, py) => this.seen.has(keyOf(px, py)) && this.open.has(keyOf(px, py)), { topology: 4 }).compute(this.me.x, this.me.y, (px, py) => route.push([px, py]));
    this.path = route.slice(1);
  }

  private drink() {
    if (this.me.potions === 0) return this.say("You have no potions.");
    if (this.me.life === this.me.full) return this.say("You are not hurt.");
    this.me.potions--;
    const healed = Math.min(12 + this.me.level * 3, this.me.full - this.me.life);
    this.me.life += healed;
    this.flash(this.me.x, this.me.y, `+${healed}`, true);
    this.say("You drink a potion.");
    this.monstersAct();
  }

  step() {
    this.flashes = this.flashes.map((flash) => ({ ...flash, life: flash.life - 1 })).filter((flash) => flash.life > 0);
    this.wait = Math.max(this.wait - 1, 0);
    if (this.path.length === 0 || this.wait > 0 || this.over) return;
    this.wait = WALK_EVERY;
    const [[x, y], ...rest] = this.path;
    const danger = this.monsters.filter((monster) => this.lit.has(keyOf(monster.x, monster.y))).length;
    this.act(x - this.me.x, y - this.me.y);
    const now = this.monsters.filter((monster) => this.lit.has(keyOf(monster.x, monster.y))).length;
    this.path = now > danger || this.me.x !== x || this.me.y !== y ? [] : rest;
  }

  private flash(x: number, y: number, text: string, good: boolean) {
    this.flashes.push({ x, y, text, life: 40, good });
  }

  /** One turn: attack what is in the way, or walk, or wait when both are 0. */
  private act(dx: number, dy: number) {
    if (this.over) return;
    const { me } = this;
    const [x, y] = [me.x + dx, me.y + dy];
    if (!this.open.has(keyOf(x, y))) return;
    const foe = this.monsters.find((monster) => monster.x === x && monster.y === y);
    if (foe) this.strike(foe);
    else {
      Object.assign(me, { x, y });
      this.pickUp();
      if (this.over) return;
      if (dx || dy) if (this.stairs.x === x && this.stairs.y === y && this.floor < DEEPEST) {
        this.floor++;
        this.score += 100;
        me.life = Math.min(me.life + 5, me.full);
        this.say(`You climb down to floor ${this.floor}.`);
        this.dig();
        return;
      }
    }
    this.look();
    this.monstersAct();
  }

  private strike(foe: Monster) {
    const { me } = this;
    const lucky = Math.random() < 0.12;
    const hurt = Math.max(Math.round(me.attack * (0.7 + Math.random() * 0.6) * (lucky ? 2 : 1)), 1);
    foe.life -= hurt;
    this.flash(foe.x, foe.y, `${hurt}${lucky ? "!" : ""}`, true);
    if (foe.life > 0) return this.say(`You hit the ${foe.kind} for ${hurt}.`);
    const { xp } = MONSTERS[foe.kind];
    this.monsters = this.monsters.filter((monster) => monster !== foe);
    this.score += xp * 5;
    me.xp += xp;
    this.say(`You defeat the ${foe.kind}.`);
    while (me.xp >= me.level * 20) {
      me.xp -= me.level * 20;
      me.level++;
      me.full += 7;
      me.life = Math.min(me.life + 12, me.full);
      me.attack += 1;
      this.say(`You reach level ${me.level}!`);
    }
  }

  private pickUp() {
    const { me } = this;
    const item = this.items.find((other) => other.x === me.x && other.y === me.y);
    if (!item) return;
    this.items = this.items.filter((other) => other !== item);
    const found: Record<ItemKind, () => string> = {
      gold: () => {
        const coins = 10 + randomInt(10 * this.floor);
        this.score += coins;
        return `You find ${coins} gold.`;
      },
      potion: () => `You pick up a potion. You carry ${++me.potions}.`,
      sword: () => `A better sword! Attack is now ${(me.attack += 2)}.`,
      shield: () => `A better shield! Armour is now ${(me.armour += 1)}.`,
      scroll: () => {
        this.open.forEach((spot) => this.seen.add(spot));
        return "A map of the whole floor!";
      },
      crown: () => {
        this.over = true;
        this.score += 2000;
        this.result = `You hold the crown! You win with ${this.score} points`;
        return "The crown is yours!";
      },
    };
    this.say(found[item.kind]());
  }

  private monstersAct() {
    const { me } = this;
    for (const monster of this.monsters) {
      if (!monster.awake) continue;
      for (let turn = 0; turn < (MONSTERS[monster.kind].quick && Math.random() < 0.5 ? 2 : 1); turn++) {
        if (Math.abs(monster.x - me.x) + Math.abs(monster.y - me.y) === 1) {
          const hurt = Math.max(Math.round(MONSTERS[monster.kind].hit * (0.8 + Math.random() * 0.8)) - me.armour, 1);
          me.life -= hurt;
          this.path = [];
          this.flash(me.x, me.y, `−${hurt}`, false);
          this.say(`The ${monster.kind} hits you for ${hurt}.`);
          if (me.life > 0) break;
          this.over = true;
          this.result = `Beaten by a ${monster.kind} on floor ${this.floor}. You scored ${this.score}`;
          return;
        }
        this.chase(monster);
      }
    }
  }

  private chase(monster: Monster) {
    const busy = new Set(this.monsters.filter((other) => other !== monster).map((other) => keyOf(other.x, other.y)));
    const route: [number, number][] = [];
    new ROT.Path.AStar(this.me.x, this.me.y, (x, y) => this.open.has(keyOf(x, y)) && !busy.has(keyOf(x, y)), { topology: 4 }).compute(monster.x, monster.y, (x, y) => route.push([x, y]));
    // A long way round means it has lost you.
    if (route.length > 2 && route.length < 24) [monster.x, monster.y] = route[1];
  }

  private corner(): [number, number] {
    return [this.me.x - Math.floor(VIEW.cols / 2), this.me.y - Math.floor(VIEW.rows / 2)];
  }

  draw(ctx: CanvasRenderingContext2D, c: Colours) {
    const [left, top] = this.corner();
    ctx.fillStyle = "#0b0e0d";
    ctx.fillRect(0, 0, WIDTH, VIEW.rows * TILE);
    for (let row = 0; row < VIEW.rows; row++) {
      for (let col = 0; col < VIEW.cols; col++) {
        const [x, y] = [left + col, top + row];
        const spot = keyOf(x, y);
        if (!this.seen.has(spot)) continue;
        const floor = this.open.has(spot);
        ctx.globalAlpha = this.lit.has(spot) ? 1 : 0.38;
        ctx.fillStyle = floor ? ((x + y) % 2 ? "#5a4d3c" : "#524636") : "#8b8478";
        ctx.fillRect(col * TILE, row * TILE, TILE, TILE);
        if (!floor) {
          ctx.fillStyle = "#6d675d";
          for (const [bx, by, bw] of [[1, 1, 17], [20, 1, 9], [1, 11, 9], [12, 11, 17], [1, 21, 17], [20, 21, 9]]) ctx.fillRect(col * TILE + bx, row * TILE + by, bw, 8);
        }
        if (this.stairs.x === x && this.stairs.y === y && this.floor < DEEPEST) {
          for (let i = 0; i < 4; i++) roundRect(ctx, col * TILE + 5 + i * 3, row * TILE + 6 + i * 5, TILE - 10 - i * 3, 4, 1, "#d9c9a3");
        }
      }
    }
    ctx.globalAlpha = 1;
    const at = (x: number, y: number) => [(x - left + 0.5) * TILE, (y - top + 0.5) * TILE] as const;
    for (const item of this.items) if (this.lit.has(keyOf(item.x, item.y))) this.drawItem(ctx, item.kind, ...at(item.x, item.y));
    for (const monster of this.monsters) if (this.lit.has(keyOf(monster.x, monster.y))) this.drawMonster(ctx, c, monster, ...at(monster.x, monster.y));

    const [mx, my] = at(this.me.x, this.me.y);
    circle(ctx, mx, my + 3, 10, "#3f78c4");
    circle(ctx, mx, my - 6, 6.5, "#f0c9a0");
    roundRect(ctx, mx + 8, my - 9, 3, 17, 1, "#e5e9e6");
    roundRect(ctx, mx - 13, my - 2, 7, 9, 3, "#c27c0e");
    ctx.font = "700 14px sans-serif";
    ctx.textAlign = "center";
    for (const flash of this.flashes) {
      const [x, y] = at(flash.x, flash.y);
      ctx.fillStyle = flash.good ? "#ffffff" : "#ff6a70";
      ctx.fillText(flash.text, x, y - 12 - (40 - flash.life) / 3);
    }
    this.drawMap(ctx, c);

    const base = VIEW.rows * TILE;
    ctx.fillStyle = c.card;
    ctx.fillRect(0, base, WIDTH, LOG);
    roundRect(ctx, 0, base, WIDTH * Math.max(this.me.life / this.me.full, 0), 4, 0, this.me.life / this.me.full > 0.35 ? c.green : c.red);
    ctx.textAlign = "left";
    ctx.font = "500 12.5px sans-serif";
    this.log.forEach((line, i) => {
      ctx.fillStyle = i === this.log.length - 1 ? c.ink : c.muted;
      ctx.fillText(line, 8, base + 20 + i * 17);
    });
    roundRect(ctx, WIDTH - 92, base + 9, 86, 32, 8, this.me.potions > 0 ? c.red : c.line);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "700 13px sans-serif";
    ctx.fillText(`Potion ×${this.me.potions}`, WIDTH - 49, base + 30);
  }

  private drawItem(ctx: CanvasRenderingContext2D, kind: ItemKind, x: number, y: number) {
    if (kind === "gold") for (const [dx, dy] of [[-5, 4], [4, 5], [0, -2]]) circle(ctx, x + dx, y + dy, 4.5, "#e3b01f");
    if (kind === "potion") {
      roundRect(ctx, x - 2.5, y - 9, 5, 7, 1, "#e5e9e6");
      circle(ctx, x, y + 3, 7, "#d21f2b");
    }
    if (kind === "sword") {
      roundRect(ctx, x - 2, y - 11, 4, 17, 1, "#e5e9e6");
      roundRect(ctx, x - 7, y + 4, 14, 3, 1, "#c27c0e");
      roundRect(ctx, x - 1.5, y + 6, 3, 6, 1, "#6b4a2b");
    }
    if (kind === "shield") {
      roundRect(ctx, x - 8, y - 9, 16, 17, 6, "#5a63b8");
      roundRect(ctx, x - 1.5, y - 6, 3, 11, 1, "#ffffff");
    }
    if (kind === "scroll") roundRect(ctx, x - 8, y - 6, 16, 12, 3, "#f0dcb8");
    if (kind !== "crown") return;
    ctx.fillStyle = "#ffcf3f";
    ctx.beginPath();
    for (const [dx, dy] of [[-11, 8], [-11, -6], [-5, 1], [0, -10], [5, 1], [11, -6], [11, 8]]) ctx.lineTo(x + dx, y + dy);
    ctx.fill();
  }

  private drawMonster(ctx: CanvasRenderingContext2D, c: Colours, { kind, life }: Monster, x: number, y: number) {
    const { paint, life: base } = MONSTERS[kind];
    const full = base + (kind === "dragon" ? 0 : this.floor);
    const size = { rat: 7, bat: 7, goblin: 9, skeleton: 10, ogre: 13, wraith: 10, dragon: 14 }[kind];
    if (kind === "bat" || kind === "dragon") {
      ctx.fillStyle = paint;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        for (const [dx, dy] of [[0, 0], [size * 1.1, -size * 0.8], [size * 1.1, size * 0.4]]) ctx.lineTo(x + dx * side, y + dy);
        ctx.fill();
      }
    }
    circle(ctx, x, y, size, paint);
    circle(ctx, x - size * 0.35, y - size * 0.2, size * 0.22, "#111614");
    circle(ctx, x + size * 0.35, y - size * 0.2, size * 0.22, "#111614");
    ctx.fillStyle = "#111614";
    ctx.fillRect(x - size * 0.4, y + size * 0.3, size * 0.8, 2);
    if (life >= full) return;
    roundRect(ctx, x - 12, y - size - 6, 24, 3.5, 1.5, "rgb(0 0 0 / 0.6)");
    roundRect(ctx, x - 12, y - size - 6, (24 * life) / full, 3.5, 1.5, c.red);
  }

  private drawMap(ctx: CanvasRenderingContext2D, c: Colours) {
    const cell = 2;
    const left = WIDTH - MAP.w * cell - 6;
    ctx.fillStyle = "rgb(0 0 0 / 0.5)";
    ctx.fillRect(left - 2, 4, MAP.w * cell + 4, MAP.h * cell + 4);
    ctx.fillStyle = "rgb(255 255 255 / 0.45)";
    for (const spot of this.seen) {
      if (!this.open.has(spot)) continue;
      const [x, y] = spot.split(",").map(Number);
      ctx.fillRect(left + x * cell, 6 + y * cell, cell, cell);
    }
    if (this.seen.has(keyOf(this.stairs.x, this.stairs.y))) circle(ctx, left + this.stairs.x * cell + 1, 7 + this.stairs.y * cell, 2.4, c.amber);
    circle(ctx, left + this.me.x * cell + 1, 7 + this.me.y * cell, 2.2, "#ff4a54");
  }
}

export const config: ArcadeConfig = { width: WIDTH, height: HEIGHT, create: () => new Dungeon(), arrows: true };
