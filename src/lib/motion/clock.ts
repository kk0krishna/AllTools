/**
 * The site's single animation clock.
 *
 * Every animated system subscribes here instead of running its own
 * requestAnimationFrame loop, so all motion shares one frame and one time
 * base. The loop only runs while something is subscribed.
 */

type Tick = (timeSeconds: number, deltaSeconds: number) => void;

const subscribers = new Set<Tick>();
let frameId: number | null = null;
let lastTime = 0;

function loop(now: number) {
  const time = now / 1000;
  // Clamp delta so a backgrounded tab doesn't produce one huge jump.
  const delta = Math.min(time - lastTime, 0.1);
  lastTime = time;
  subscribers.forEach((tick) => tick(time, delta));
  frameId = subscribers.size > 0 ? requestAnimationFrame(loop) : null;
}

export function subscribeToClock(tick: Tick): () => void {
  subscribers.add(tick);
  if (frameId === null && typeof window !== "undefined") {
    lastTime = performance.now() / 1000;
    frameId = requestAnimationFrame(loop);
  }
  return () => {
    subscribers.delete(tick);
    if (subscribers.size === 0 && frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  };
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
