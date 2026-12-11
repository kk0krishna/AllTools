"use client";

/** Dragging cards with a finger or mouse. Mark cards with `data-drag` and places to drop them with `data-drop`. */
import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";

const START_PIXELS = 7;

interface Drag {
  key: string;
  dx: number;
  dy: number;
}

export function useCardDrag(onDrop: (from: string, to: string) => void) {
  const start = useRef<{ key: string; x: number; y: number; id: number } | null>(null);
  const dragged = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);

  const finish = (event: PointerEvent, drop: boolean) => {
    if (drop && drag) {
      const to = document
        .elementsFromPoint(event.clientX, event.clientY)
        .map((element) => element.closest<HTMLElement>("[data-drop]")?.dataset.drop)
        .find((key) => key !== undefined && !drag.key.startsWith(`${key}:`));
      if (to !== undefined) onDrop(drag.key, to);
    }
    start.current = null;
    setDrag(null);
  };

  return {
    /** Spread on the element that holds all the cards. */
    table: {
      onPointerDown: (event: PointerEvent) => {
        const card = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-drag]") : null;
        dragged.current = false;
        if (card && event.isPrimary) start.current = { key: card.dataset.drag!, x: event.clientX, y: event.clientY, id: event.pointerId };
      },
      onPointerMove: (event: PointerEvent) => {
        if (!start.current) return;
        const { key, x, y, id } = start.current;
        const [dx, dy] = [event.clientX - x, event.clientY - y];
        if (!drag && Math.hypot(dx, dy) < START_PIXELS) return;
        if (!drag) event.currentTarget.setPointerCapture(id);
        dragged.current = true;
        setDrag({ key, dx, dy });
      },
      onPointerUp: (event: PointerEvent) => finish(event, true),
      onPointerCancel: (event: PointerEvent) => finish(event, false),
      // The press that ends a drag is not a tap as well.
      onClickCapture: (event: MouseEvent) => {
        if (!dragged.current) return;
        dragged.current = false;
        event.stopPropagation();
        event.preventDefault();
      },
    },
    dragging: drag?.key ?? null,
    /** Style for a card that is being carried. */
    carried: (drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, position: "relative", zIndex: 40, pointerEvents: "none", transition: "none" } : {}) as CSSProperties,
  };
}
