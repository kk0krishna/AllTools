"use client";

/** Magic Cube: a 3D twisty cube drawn with three.js. Drag a face to turn it, drag the background to look round. */
import { useEffect, useEffectEvent, useRef, useState } from "react";
import * as THREE from "three";
import { Choice, formatTime, GameLayout, useBest, useGameKeys, useTicker, type GameProps } from "../kit";
import { applyTurn, inLayer, isSolved, newCube, scramble, type Axis, type Block, type Turn } from "../logic/twisty";

/** Colours of the +x, -x, +y, -y, +z and -z sides. */
const SIDES = ["#d21f2b", "#e8872a", "#fbf8ef", "#f2c92e", "#2f8f5a", "#3566c2"];
const TURN_MS = 170;
const DRAG_PIXELS = 14;
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

/** Letters as cubers write them: the face, and the way a plain letter turns it. */
const FACES: Record<string, Turn> = {
  r: { axis: 0, layer: 1, way: -1 },
  l: { axis: 0, layer: -1, way: 1 },
  u: { axis: 1, layer: 1, way: -1 },
  d: { axis: 1, layer: -1, way: 1 },
  f: { axis: 2, layer: 1, way: -1 },
  b: { axis: 2, layer: -1, way: 1 },
};

const flip = (turn: Turn): Turn => ({ ...turn, way: turn.way === 1 ? -1 : 1 });

/** Owns the 3D scene. React tells it which turns to play and hears back when each is finished. */
class Scene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  private meshes = new Map<string, THREE.Mesh>();
  private pivot = new THREE.Group();
  private cube: readonly Block[] = newCube();
  private queue: { turn: Turn; ms: number }[] = [];
  private playing: { turn: Turn; ms: number; from: number } | null = null;
  private view = { around: 0.65, up: 0.5 };
  private frame = 0;
  private drag: { x: number; y: number; hit: { point: THREE.Vector3; normal: THREE.Vector3 } | null } | null = null;
  private readonly holder: HTMLElement;
  private readonly onTurned: (turn: Turn, left: number, cube: readonly Block[]) => void;
  private readonly onSwipe: (turn: Turn) => void;

  constructor(holder: HTMLElement, onTurned: (turn: Turn, left: number, cube: readonly Block[]) => void, onSwipe: (turn: Turn) => void) {
    this.holder = holder;
    this.onTurned = onTurned;
    this.onSwipe = onSwipe;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    holder.append(this.renderer.domElement);
    this.scene.add(new THREE.AmbientLight("#ffffff", 1.9), this.pivot);
    const sun = new THREE.DirectionalLight("#ffffff", 1.8);
    sun.position.set(4, 7, 5);
    this.scene.add(sun);
    const geometry = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    const black = new THREE.MeshStandardMaterial({ color: "#15191a", roughness: 0.6 });
    const sticker = new THREE.PlaneGeometry(0.82, 0.82);
    const paints = SIDES.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.45 }));
    for (const { home } of this.cube) {
      const block = new THREE.Mesh(geometry, black);
      home.forEach((place, axis) => {
        if (place === 0) return;
        const face = new THREE.Mesh(sticker, paints[axis * 2 + (place > 0 ? 0 : 1)]);
        face.position.setComponent(axis, place * 0.485);
        face.lookAt(face.position.clone().multiplyScalar(2));
        block.add(face);
      });
      this.meshes.set(home.join(), block);
      this.scene.add(block);
    }
    this.place();
    this.watch();
    this.frame = requestAnimationFrame(this.loop);
  }

  /** Puts every block where the rules say it is. */
  private place() {
    for (const block of this.cube) {
      const mesh = this.meshes.get(block.home.join())!;
      this.scene.attach(mesh);
      mesh.position.set(...block.at);
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...(block.axes.map((axis) => new THREE.Vector3(...axis)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3])));
    }
  }

  get busy() {
    return this.playing !== null || this.queue.length > 0;
  }

  play(turns: readonly Turn[], ms = TURN_MS) {
    this.queue.push(...turns.map((turn) => ({ turn, ms })));
  }

  reset() {
    this.queue = [];
    this.playing = null;
    this.cube = newCube();
    this.place();
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    if (!this.playing && this.queue.length > 0) {
      this.playing = { ...this.queue.shift()!, from: now };
      this.pivot.rotation.set(0, 0, 0);
      this.pivot.updateMatrixWorld();
      for (const block of this.cube) if (inLayer(block, this.playing.turn)) this.pivot.attach(this.meshes.get(block.home.join())!);
    }
    if (this.playing) {
      const { turn, ms, from } = this.playing;
      const part = Math.min((now - from) / ms, 1);
      const eased = 1 - (1 - part) ** 2;
      this.pivot.setRotationFromAxisAngle(AXES[turn.axis], (turn.way * eased * Math.PI) / 2);
      if (part === 1) {
        this.playing = null;
        this.cube = applyTurn(this.cube, turn);
        this.place();
        this.onTurned(turn, this.queue.length, this.cube);
      }
    }
    const { clientWidth: size } = this.holder;
    if (this.renderer.domElement.clientWidth !== size) this.renderer.setSize(size, size);
    const { around, up } = this.view;
    this.camera.position.set(Math.sin(around) * Math.cos(up), Math.sin(up), Math.cos(around) * Math.cos(up)).multiplyScalar(8.6);
    this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
  };

  private hitAt(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const spot = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(spot, this.camera);
    const [hit] = ray.intersectObjects([...this.meshes.values()], false);
    if (!hit?.face) return null;
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).round();
    return { point: hit.point, normal };
  }

  private watch() {
    const canvas = this.renderer.domElement;
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (event) => {
      canvas.setPointerCapture(event.pointerId);
      this.drag = { x: event.clientX, y: event.clientY, hit: this.hitAt(event) };
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!this.drag) return;
      const [dx, dy] = [event.clientX - this.drag.x, event.clientY - this.drag.y];
      if (!this.drag.hit) {
        this.view.around -= dx * 0.008;
        this.view.up = Math.min(Math.max(this.view.up + dy * 0.008, -1.4), 1.4);
        this.drag = { ...this.drag, x: event.clientX, y: event.clientY };
        return;
      }
      if (Math.hypot(dx, dy) < DRAG_PIXELS) return;
      const turn = this.turnFor(this.drag.hit, dx, dy);
      this.drag = null;
      if (turn && !this.busy) this.onSwipe(turn);
    });
    const end = () => (this.drag = null);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
  }

  /** Finds the turn whose movement on screen best follows the finger. */
  private turnFor({ point, normal }: { point: THREE.Vector3; normal: THREE.Vector3 }, dx: number, dy: number): Turn | null {
    const toScreen = (at: THREE.Vector3) => at.clone().project(this.camera);
    const start = toScreen(point);
    let best: { turn: Turn; fit: number } | null = null;
    for (const axis of [0, 1, 2] as const) {
      if (Math.abs(normal.getComponent(axis)) > 0.5) continue;
      const along = AXES[axis].clone().cross(point).normalize();
      const end = toScreen(point.clone().addScaledVector(along, 0.3));
      const [sx, sy] = [end.x - start.x, start.y - end.y];
      const fit = (sx * dx + sy * dy) / (Math.hypot(sx, sy) * Math.hypot(dx, dy) || 1);
      const layer = Math.round(Math.min(Math.max(point.getComponent(axis), -1), 1)) as Turn["layer"];
      if (!best || Math.abs(fit) > best.fit) best = { turn: { axis: axis as Axis, layer, way: fit > 0 ? 1 : -1 }, fit: Math.abs(fit) };
    }
    return best?.turn ?? null;
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

type Phase = "ready" | "mixing" | "solving" | "solved";

export default function MagicCube({ slug }: GameProps) {
  const holder = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [history, setHistory] = useState<Turn[]>([]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [undoing, setUndoing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [mix, setMix] = useState(20);
  const [broken, setBroken] = useState(false);
  const [best, report] = useBest(`${slug}-${mix}`, "lower");
  useTicker(phase === "solving", 1000, () => setSeconds((old) => old + 1));

  const turned = useEffectEvent((turn: Turn, left: number, cube: readonly Block[]) => {
    if (phase === "mixing") {
      if (left === 0) setPhase("solving");
      return;
    }
    setUndoing(false);
    setHistory(undoing ? history.slice(0, -1) : [...history, turn]);
    if (phase !== "solving" || !isSolved(cube)) return;
    setPhase("solved");
    report(seconds);
  });
  const play = (turn: Turn) => {
    if (phase !== "mixing" && !scene.current?.busy) scene.current?.play([turn]);
  };
  const swiped = useEffectEvent(play);

  useEffect(() => {
    if (!holder.current) return;
    let made: Scene;
    try {
      made = new Scene(holder.current, (turn, left, cube) => turned(turn, left, cube), (turn) => swiped(turn));
    } catch {
      // No WebGL in this browser: say so instead of showing an empty square.
      const id = setTimeout(() => setBroken(true));
      return () => clearTimeout(id);
    }
    scene.current = made;
    return () => {
      made.dispose();
      scene.current = null;
    };
  }, []);

  const start = (count = mix) => {
    setMix(count);
    scene.current?.reset();
    setHistory([]);
    setSeconds(0);
    setPhase("mixing");
    scene.current?.play(scramble(count), 70);
  };

  useGameKeys((event) => {
    const turn = FACES[event.key.toLowerCase()];
    if (!turn) return false;
    play(event.shiftKey ? flip(turn) : turn);
    return true;
  });

  const status = broken ? "This browser cannot show 3D" : { ready: "Try it, or press Mix to play", mixing: "Mixing…", solving: "Solve the cube", solved: `Solved in ${formatTime(seconds)} and ${history.length} turns. You win!` }[phase];
  return (
    <GameLayout
      status={status}
      stats={[["Time", formatTime(seconds)], ["Turns", history.length], ["Best", best === null ? "–" : formatTime(best)]]}
      over={phase === "solved"}
      onRestart={() => start()}
      restartLabel="Mix"
      options={
        <>
          <button
            type="button"
            className="chip disabled:opacity-40"
            disabled={history.length === 0 || phase === "mixing" || phase === "solved"}
            onClick={() => {
              if (scene.current?.busy) return;
              setUndoing(true);
              scene.current?.play([flip(history[history.length - 1])]);
            }}
          >
            Undo
          </button>
          <Choice label="Mix" value={mix} onChange={start} options={[[3, "Easy, 3 turns"], [6, "Medium, 6"], [20, "Full, 20"]]} />
          <div role="group" aria-label="Turn a face">
            <p className="meta mb-2">Turn a face</p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(FACES).flatMap(([letter, turn]) => [
                <button key={letter} type="button" className="chip min-w-10 justify-center" onClick={() => play(turn)}>
                  {letter.toUpperCase()}
                </button>,
                <button key={`${letter}'`} type="button" className="chip min-w-10 justify-center" aria-label={`${letter.toUpperCase()} the other way`} onClick={() => play(flip(turn))}>
                  {letter.toUpperCase()}′
                </button>,
              ])}
            </div>
          </div>
        </>
      }
    >
      <div ref={holder} role="img" aria-label="Magic cube" className="mx-auto aspect-square w-full max-w-(--board) touch-none overflow-hidden rounded-[var(--radius)] border border-border bg-card" />
    </GameLayout>
  );
}
