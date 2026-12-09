"use client";

import { Bold, Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Item } from "./model";
import type { EditorTool, Look } from "./tools";

const COLORED = ["text", "draw", "line", "arrow", "rect", "ellipse", "check", "cross", "highlight"];
const STROKED = ["draw", "line", "arrow", "rect", "ellipse", "check", "cross"];
const FILLED = ["text", "rect", "ellipse"];
const FADED = ["text", "image", "draw", "line", "arrow", "rect", "ellipse"];

/** Settings of the selected item, or of the tool about to be used. */
export function PropertyBar({ item, tool, look, onChange, onDuplicate, onDelete }: {
  item: Item | undefined;
  tool: EditorTool;
  look: Look;
  onChange: (patch: Partial<Item>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const kind = item?.kind ?? tool;
  const v = item ?? look;
  const field = kind.startsWith("field-") ? item : undefined;
  const [name = "", ...options] = field?.text.split("\n") ?? [];
  const input = "h-8 rounded-md border bg-background px-2 text-sm";
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 border-b bg-muted/30 px-3 py-1.5 text-sm">
      {COLORED.includes(kind) && (
        <label className="flex items-center gap-1.5">
          Color <input type="color" value={v.color} onChange={(e) => onChange({ color: e.target.value })} className="h-7 w-9 rounded border" />
        </label>
      )}
      {FILLED.includes(kind) && (
        <span className="flex items-center gap-1.5">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={Boolean(v.fill)} onChange={(e) => onChange({ fill: e.target.checked ? "#ffffff" : "" })} className="size-4 accent-primary" />
            Background
          </label>
          {v.fill && <input type="color" aria-label="Background color" value={v.fill} onChange={(e) => onChange({ fill: e.target.value })} className="h-7 w-9 rounded border" />}
        </span>
      )}
      {kind === "text" && (
        <>
          <label className="flex items-center gap-1.5">
            Size <input type="number" min={4} max={200} value={v.size} onChange={(e) => onChange({ size: Math.min(200, Math.max(4, Number(e.target.value) || 4)) })} className={`${input} w-16`} />
          </label>
          <Button size="icon-sm" variant={v.bold ? "default" : "outline"} aria-label="Bold" aria-pressed={v.bold} onClick={() => onChange({ bold: !v.bold })}><Bold /></Button>
        </>
      )}
      {STROKED.includes(kind) && (
        <label className="flex items-center gap-1.5">
          Thickness <input type="range" min={0.5} max={16} step={0.5} value={v.stroke} onChange={(e) => onChange({ stroke: Number(e.target.value) })} className="w-24 accent-primary" />
        </label>
      )}
      {FADED.includes(kind) && (
        <label className="flex items-center gap-1.5">
          Opacity <input type="range" min={0.1} max={1} step={0.05} value={v.opacity} onChange={(e) => onChange({ opacity: Number(e.target.value) })} className="w-24 accent-primary" />
        </label>
      )}
      {item?.kind === "comment" && (
        <textarea aria-label="Comment text" rows={1} autoFocus placeholder="Write your comment" value={item.text} onChange={(e) => onChange({ text: e.target.value })} className="min-w-60 flex-1 rounded-md border bg-background px-2 py-1 text-sm" />
      )}
      {field && (
        <label className="flex items-center gap-1.5">
          Field name <input value={name} onChange={(e) => onChange({ text: [e.target.value, ...options].join("\n") })} className={`${input} w-40`} />
        </label>
      )}
      {field?.kind === "field-dropdown" && (
        <label className="flex items-center gap-1.5">
          Choices, one per line
          <textarea rows={2} value={options.join("\n")} onChange={(e) => onChange({ text: `${name}\n${e.target.value}` })} className="w-44 rounded-md border bg-background px-2 py-1 text-sm" />
        </label>
      )}
      {item && (
        <span className="ml-auto flex gap-1">
          <Button size="sm" variant="outline" onClick={onDuplicate}><Copy /> Duplicate</Button>
          <Button size="sm" variant="destructive" onClick={onDelete}><Trash2 /> Delete</Button>
        </span>
      )}
    </div>
  );
}
