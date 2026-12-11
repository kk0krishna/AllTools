"use client";

/** Stack Tower: drop each sliding slab on the one below. What hangs over is cut off. Drawn with three.js. */
import { useEffect, useEffectEvent, useRef, useState } from "react";
import * as THREE from "three";
import { GameLayout, useBest, useGameKeys, type GameProps } from "../kit";

const SLAB = 0.5;
const START = 3;
const REACH = 4.6;
const PERFECT = 0.1;
const GROW_AFTER = 3;

interface Slab {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  w: number;
  d: number;
}

class Tower {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 200);
  private geometry = new THREE.BoxGeometry(1, 1, 1);
  private slabs: Slab[] = [];
  private moving: (Slab & { way: 1 | -1 }) | null = null;
  private scraps: { mesh: THREE.Mesh; speed: number; spin: number }[] = [];
  private height = 0;
  private frame = 0;
  private last = 0;
  private streak = 0;
  private hue = Math.random();
  private readonly holder: HTMLElement;
  private readonly onDrop: (score: number, perfect: boolean) => void;
  private readonly onMiss: (score: number) => void;

  constructor(holder: HTMLElement, onDrop: (score: number, perfect: boolean) => void, onMiss: (score: number) => void) {
    this.holder = holder;
    this.onDrop = onDrop;
    this.onMiss = onMiss;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    holder.append(this.renderer.domElement);
    this.scene.add(new THREE.AmbientLight("#ffffff", 1.6));
    const sun = new THREE.DirectionalLight("#ffffff", 2.2);
    sun.position.set(3, 8, 5);
    this.scene.add(sun);
    this.reset();
    this.frame = requestAnimationFrame(this.loop);
  }

  private make(x: number, level: number, z: number, w: number, d: number): THREE.Mesh {
    const colour = new THREE.Color().setHSL((this.hue + level * 0.028) % 1, 0.55, 0.55);
    const mesh = new THREE.Mesh(this.geometry, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.7 }));
    mesh.scale.set(w, SLAB, d);
    mesh.position.set(x, level * SLAB, z);
    this.scene.add(mesh);
    return mesh;
  }

  private drop(mesh: THREE.Mesh) {
    this.scene.remove(mesh);
    (mesh.material as THREE.Material).dispose();
  }

  reset() {
    for (const { mesh } of [...this.slabs, ...this.scraps, ...(this.moving ? [this.moving] : [])]) this.drop(mesh);
    this.hue = Math.random();
    this.slabs = [];
    this.scraps = [];
    this.moving = null;
    this.streak = 0;
    for (let level = -6; level <= 0; level++) this.slabs.push({ mesh: this.make(0, level, 0, START, START), x: 0, z: 0, w: START, d: START });
    this.height = 0;
  }

  get score() {
    return this.slabs.length - 7;
  }

  /** Sends in the next slab, from the left and from the back in turn. */
  next() {
    const top = this.slabs[this.slabs.length - 1];
    const level = this.score + 1;
    const alongX = level % 2 === 1;
    const x = alongX ? -REACH : top.x;
    const z = alongX ? top.z : -REACH;
    this.moving = { mesh: this.make(x, level, z, top.w, top.d), x, z, w: top.w, d: top.d, way: 1 };
  }

  place() {
    const slab = this.moving;
    if (!slab) return;
    const top = this.slabs[this.slabs.length - 1];
    const level = this.score + 1;
    const axis = level % 2 === 1 ? "x" : "z";
    const side = axis === "x" ? "w" : "d";
    const off = slab[axis] - top[axis];
    this.moving = null;
    if (Math.abs(off) >= top[side]) {
      this.scraps.push({ mesh: slab.mesh, speed: 0, spin: 0.02 });
      this.onMiss(this.score);
      return;
    }
    const perfect = Math.abs(off) < PERFECT;
    this.streak = perfect ? this.streak + 1 : 0;
    let size = perfect ? top[side] : top[side] - Math.abs(off);
    // Several perfect drops in a row win back a little width.
    if (this.streak >= GROW_AFTER) size = Math.min(size + 0.2, START);
    const middle = perfect ? top[axis] : top[axis] + off / 2;
    const kept = { ...slab, [axis]: middle, [side]: size };
    this.drop(slab.mesh);
    this.slabs.push({ x: kept.x, z: kept.z, w: kept.w, d: kept.d, mesh: this.make(kept.x, level, kept.z, kept.w, kept.d) });
    if (!perfect) {
      const cut = Math.abs(off);
      const at = middle + (Math.sign(off) * (size + cut)) / 2;
      const mesh = axis === "x" ? this.make(at, level, kept.z, cut, kept.d) : this.make(kept.x, level, at, kept.w, cut);
      this.scraps.push({ mesh, speed: 0, spin: Math.sign(off) * 0.03 });
    }
    this.onDrop(this.score, perfect);
    this.next();
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const steps = Math.min((now - this.last) / (1000 / 60), 3);
    this.last = now;
    if (this.moving) {
      const axis = (this.score + 1) % 2 === 1 ? "x" : "z";
      const slab = this.moving;
      slab[axis] += slab.way * Math.min(0.055 + this.score * 0.0011, 0.13) * steps;
      if (Math.abs(slab[axis]) > REACH) slab.way = slab[axis] > 0 ? -1 : 1;
      slab.mesh.position[axis] = slab[axis];
    }
    this.scraps = this.scraps.filter((scrap) => {
      scrap.speed += 0.012 * steps;
      scrap.mesh.position.y -= scrap.speed * steps;
      scrap.mesh.rotation.z -= scrap.spin * steps;
      if (scrap.mesh.position.y > this.height - 14) return true;
      this.drop(scrap.mesh);
      return false;
    });
    const { clientWidth: width, clientHeight: tall } = this.holder;
    const canvas = this.renderer.domElement;
    if (canvas.clientWidth !== width || canvas.clientHeight !== tall) {
      this.renderer.setSize(width, tall);
      const half = 5;
      this.camera.left = (-half * width) / tall;
      this.camera.right = (half * width) / tall;
      this.camera.top = half;
      this.camera.bottom = -half;
      this.camera.updateProjectionMatrix();
    }
    this.height += (Math.max(this.score, 0) * SLAB - this.height) * 0.08;
    this.camera.position.set(10, this.height + 9, 10);
    this.camera.lookAt(0, this.height, 0);
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.reset();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

type Phase = "ready" | "playing" | "over";

export default function StackTower({ slug }: GameProps) {
  const holder = useRef<HTMLDivElement>(null);
  const tower = useRef<Tower | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [score, setScore] = useState(0);
  const [perfect, setPerfect] = useState(0);
  const [broken, setBroken] = useState(false);
  const [best, report] = useBest(slug);

  const dropped = useEffectEvent((next: number, isPerfect: boolean) => {
    setScore(next);
    setPerfect(isPerfect ? perfect + 1 : 0);
  });
  const missed = useEffectEvent((final: number) => {
    setPhase("over");
    report(final);
  });

  useEffect(() => {
    if (!holder.current) return;
    let made: Tower;
    try {
      made = new Tower(holder.current, (next, isPerfect) => dropped(next, isPerfect), (final) => missed(final));
    } catch {
      const id = setTimeout(() => setBroken(true));
      return () => clearTimeout(id);
    }
    tower.current = made;
    return () => {
      made.dispose();
      tower.current = null;
    };
  }, []);

  const start = () => {
    tower.current?.reset();
    tower.current?.next();
    setScore(0);
    setPerfect(0);
    setPhase("playing");
  };
  const press = () => {
    if (phase === "playing") tower.current?.place();
    else start();
  };
  useGameKeys((event) => {
    if (event.key !== " " && event.key !== "Enter" && event.key !== "ArrowDown") return false;
    if (!event.repeat) press();
    return true;
  });

  const status = broken ? "This browser cannot show 3D" : phase === "over" ? `The tower stands ${score} high` : phase === "ready" ? "Tap or press Space to start" : perfect > 1 ? `Perfect ×${perfect}` : perfect === 1 ? "Perfect!" : "Drop the slab";
  return (
    <GameLayout status={status} stats={[["Height", score], ["Best", Math.max(best ?? 0, score)]]} over={phase === "over"} onRestart={start} restartLabel={phase === "ready" ? "Start" : "Restart"}>
      <div
        ref={holder}
        role="button"
        tabIndex={0}
        aria-label="Drop the slab"
        onPointerDown={press}
        className="mx-auto h-(--board-room) max-h-[48rem] w-full max-w-(--board) cursor-pointer touch-none overflow-hidden rounded-[var(--radius)] border border-border bg-card"
      />
    </GameLayout>
  );
}
