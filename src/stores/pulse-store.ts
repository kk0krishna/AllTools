/**
 * Pulse bus: lets any interaction (typing in search, picking a filter)
 * ask the rhythm strip for an extra beat. Fire-and-forget; no React state.
 */

type BeatListener = () => void;

const listeners = new Set<BeatListener>();

export function triggerBeat(): void {
  listeners.forEach((listener) => listener());
}

export function onBeat(listener: BeatListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
