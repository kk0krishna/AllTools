"use client";

import type { PointerEvent } from "react";
import { MessageSquare } from "lucide-react";
import { LINE_HEIGHT, MARKS, arrowHead, type Item } from "./model";

const path = (points: [number, number][], w: number, h: number) => points.map(([x, y], i) => `${i ? "L" : "M"}${x * w} ${y * h}`).join("");

/** How an item looks on screen. Units are points; the parent scales the whole page. */
function Content({ item, editing, onText }: { item: Item; editing: boolean; onText: (text: string) => void }) {
  const { kind, w, h, color, fill, stroke, opacity } = item;
  if (kind === "text") {
    const style = {
      fontFamily: "Helvetica, Arial, system-ui, sans-serif", fontSize: item.size, lineHeight: LINE_HEIGHT, color,
      fontWeight: item.bold ? 700 : 400, background: fill || undefined, opacity, width: w, height: h,
    };
    return editing ? (
      <textarea
        autoFocus
        aria-label="Text"
        value={item.text}
        onChange={(e) => onText(e.target.value)}
        onPointerDown={(e) => e.stopPropagation()}
        onFocus={(e) => e.target.select()}
        style={{ ...style, width: w + item.size }}
        className="block resize-none overflow-hidden border-0 bg-transparent p-0 whitespace-pre outline-none"
      />
    ) : <div style={style} className="whitespace-pre">{item.text}</div>;
  }
  if (kind === "image") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.src} alt="" draggable={false} style={{ width: w, height: h, opacity }} className="block max-w-none select-none" />;
  }
  if (kind === "highlight") return <div style={{ width: w, height: h, background: color, opacity: 0.45 }} />;
  if (kind === "whiteout") return <div style={{ width: w, height: h }} className="bg-white outline-1 outline-dashed outline-neutral-300" />;
  if (kind === "redact") return <div style={{ width: w, height: h }} className="bg-black" />;
  if (kind === "comment") {
    return <div title={item.text} className="grid size-5 place-items-center rounded-sm bg-amber-300 text-black"><MessageSquare size={13} /></div>;
  }
  if (kind.startsWith("field-")) {
    const label = item.text.split("\n")[0];
    return (
      <div style={{ width: w, height: h, fontSize: Math.min(10, h * 0.7) }} className="flex items-center overflow-hidden border border-dashed border-blue-600 bg-blue-500/15 px-1 whitespace-nowrap text-blue-900">
        {kind === "field-check" ? "☐" : `${label}${kind === "field-dropdown" ? " ▾" : ""}`}
      </div>
    );
  }
  const lines = kind === "check" || kind === "cross" ? MARKS[kind] : item.points ? [item.points, ...(kind === "arrow" && item.points.length > 1 ? arrowHead(item.points, w, h, stroke).map((t) => [item.points!.at(-1)!, t] as [number, number][]) : [])] : [];
  return (
    <svg width={w} height={h} className="block overflow-visible" opacity={opacity} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {kind === "rect" && <rect width={w} height={h} fill={fill || "none"} />}
      {kind === "ellipse" && <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={fill || "none"} />}
      {lines.map((p, i) => <path key={i} d={path(p, w, h)} />)}
      {/* Thin strokes are hard to hit; this wide invisible one takes the click */}
      {lines.map((p, i) => <path key={`hit${i}`} d={path(p, w, h)} stroke="transparent" strokeWidth={Math.max(12, stroke)} />)}
    </svg>
  );
}

export function ItemView({ item, zoom, selected, editing, active, onGrab, onEdit, onText }: {
  item: Item;
  zoom: number;
  selected: boolean;
  editing: boolean;
  /** False while a drawing tool is chosen, so clicks reach the page. */
  active: boolean;
  onGrab: (e: PointerEvent, handle: "move" | "resize") => void;
  onEdit: () => void;
  onText: (text: string) => void;
}) {
  const handle = 12 / zoom;
  const resizable = item.kind !== "text" && item.kind !== "comment";
  return (
    <div
      role="button"
      tabIndex={-1}
      aria-label={`${item.kind.replace("field-", "form field: ")}${item.text ? `, ${item.text}` : ""}`}
      style={{ position: "absolute", left: item.x, top: item.y, width: item.w, height: item.h, outlineWidth: 1.5 / zoom, outlineOffset: 2 / zoom, pointerEvents: active ? "auto" : "none" }}
      className={`touch-none ${active ? "cursor-move" : ""} ${selected ? "outline-solid outline-blue-600" : "outline-none"}`}
      onPointerDown={(e) => !editing && onGrab(e, "move")}
      onDoubleClick={onEdit}
    >
      <Content item={item} editing={editing} onText={onText} />
      {selected && resizable && (
        <span
          onPointerDown={(e) => onGrab(e, "resize")}
          style={{ position: "absolute", right: -handle / 2, bottom: -handle / 2, width: handle, height: handle, borderWidth: 1.5 / zoom }}
          className="cursor-nwse-resize touch-none rounded-full border-blue-600 bg-white"
        />
      )}
    </div>
  );
}
