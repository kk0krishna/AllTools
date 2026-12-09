import type { EditorPage, Item } from "./model";

export interface Snapshot {
  pages: EditorPage[];
  items: Item[];
}

export interface History {
  past: Snapshot[];
  now: Snapshot;
  future: Snapshot[];
}

export type HistoryAction =
  | { type: "reset"; snapshot: Snapshot }
  /** A finished change: can be undone. */
  | { type: "apply"; change: (s: Snapshot) => Snapshot }
  /** In the middle of a drag or while typing: no undo step. */
  | { type: "live"; change: (s: Snapshot) => Snapshot }
  /** The drag or typing that began at `base` is finished. */
  | { type: "commit"; base: Snapshot }
  | { type: "undo" }
  | { type: "redo" };

const LIMIT = 100;

export function historyReducer(h: History, a: HistoryAction): History {
  switch (a.type) {
    case "reset":
      return { past: [], now: a.snapshot, future: [] };
    case "apply":
      return { past: [...h.past, h.now].slice(-LIMIT), now: a.change(h.now), future: [] };
    case "live":
      return { ...h, now: a.change(h.now) };
    case "commit":
      return h.now === a.base ? h : { past: [...h.past, a.base].slice(-LIMIT), now: h.now, future: [] };
    case "undo": {
      const last = h.past.at(-1);
      return last ? { past: h.past.slice(0, -1), now: last, future: [h.now, ...h.future] } : h;
    }
    case "redo": {
      const [next, ...future] = h.future;
      return next ? { past: [...h.past, h.now], now: next, future } : h;
    }
  }
}
