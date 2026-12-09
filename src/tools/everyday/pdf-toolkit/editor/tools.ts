import {
  ArrowUpRight, Check, CheckSquare, ChevronDownSquare, Circle, Eraser, EyeOff, Highlighter, Image as ImageIcon, MessageSquare, Minus,
  MousePointer2, Pencil, Signature, Square, TextCursorInput, Type, WrapText, X, type LucideIcon,
} from "lucide-react";
import { LINE_HEIGHT, type Item, type ItemKind } from "./model";

export type EditorTool = "select" | "signature" | ItemKind;
export type EditorMode = "edit" | "annotate" | "fill" | "sign" | "redact" | "form";

export const TOOLS: Record<EditorTool, { label: string; icon: LucideIcon }> = {
  select: { label: "Select", icon: MousePointer2 },
  text: { label: "Text", icon: Type },
  signature: { label: "Signature", icon: Signature },
  image: { label: "Image", icon: ImageIcon },
  highlight: { label: "Highlight", icon: Highlighter },
  draw: { label: "Draw", icon: Pencil },
  line: { label: "Line", icon: Minus },
  arrow: { label: "Arrow", icon: ArrowUpRight },
  rect: { label: "Rectangle", icon: Square },
  ellipse: { label: "Ellipse", icon: Circle },
  check: { label: "Check mark", icon: Check },
  cross: { label: "Cross", icon: X },
  comment: { label: "Comment", icon: MessageSquare },
  whiteout: { label: "White out", icon: Eraser },
  redact: { label: "Black out", icon: EyeOff },
  "field-text": { label: "Text field", icon: TextCursorInput },
  "field-multiline": { label: "Long text field", icon: WrapText },
  "field-check": { label: "Checkbox", icon: CheckSquare },
  "field-dropdown": { label: "Dropdown", icon: ChevronDownSquare },
};

interface ModeSetup {
  tools: EditorTool[];
  start: EditorTool;
  /** Show the PDF's own form fields as inputs. */
  form: boolean;
  /** Allow moving, rotating, adding and deleting pages. */
  pages: boolean;
  save: string;
  hint: string;
  blank?: boolean;
}

export const MODES: Record<EditorMode, ModeSetup> = {
  edit: {
    tools: ["select", "text", "signature", "image", "highlight", "draw", "line", "arrow", "rect", "ellipse", "check", "cross", "comment", "whiteout", "redact"],
    start: "select", form: true, pages: true, save: "Save PDF", blank: true,
    hint: "Pick a tool, then click or drag on the page. To change existing text, cover it with White out and type over it.",
  },
  annotate: {
    tools: ["select", "highlight", "text", "comment", "draw", "line", "arrow", "rect", "ellipse"],
    start: "highlight", form: false, pages: false, save: "Save PDF", hint: "Drag over text to highlight it, or pick another tool.",
  },
  fill: {
    tools: ["select", "text", "check", "cross", "signature", "image"],
    start: "select", form: true, pages: false, save: "Save PDF", hint: "Fill in the blue fields. If the form has none, use Text and Check mark anywhere on the page.",
  },
  sign: {
    tools: ["select", "signature", "text", "image", "check"],
    start: "select", form: false, pages: false, save: "Save signed PDF", hint: "Add your signature, then drag it into place. Use the round handle to resize it.",
  },
  redact: {
    tools: ["select", "redact"],
    start: "redact", form: false, pages: false, save: "Black out and save",
    hint: "Drag over everything that must disappear. Those pages are saved as pictures, so the hidden text cannot be recovered. Bookmarks and file properties are not touched: check them too.",
  },
  form: {
    tools: ["select", "field-text", "field-multiline", "field-check", "field-dropdown", "text", "rect", "line", "image"],
    start: "field-text", form: false, pages: true, save: "Save form", blank: true, hint: "Drag a box where people should type. Select a field to give it a name.",
  },
};

export interface Look {
  color: string;
  fill: string;
  stroke: number;
  size: number;
  bold: boolean;
  opacity: number;
}

export const DEFAULT_LOOK: Look = { color: "#111111", fill: "", stroke: 2, size: 14, bold: false, opacity: 1 };
export const HIGHLIGHT = "#fde047";

const DEFAULT_SIZE: Partial<Record<ItemKind, [number, number]>> = {
  check: [18, 18], cross: [18, 18], comment: [20, 20], "field-text": [180, 22], "field-multiline": [240, 70], "field-check": [16, 16], "field-dropdown": [160, 22],
};
export const defaultSize = (kind: ItemKind): [number, number] => DEFAULT_SIZE[kind] ?? [120, 60];

const DEFAULT_TEXT: Partial<Record<ItemKind, string>> = {
  text: "Text", "field-text": "Text field", "field-multiline": "Long text", "field-check": "Checkbox", "field-dropdown": "Dropdown\nOption 1\nOption 2",
};

let counter = 0;
export const newId = () => `i${++counter}_${Math.random().toString(36).slice(2, 7)}`;

export function makeItem(kind: ItemKind, page: string, look: Look, at: Partial<Item>): Item {
  return {
    id: newId(), page, kind, x: 0, y: 0, w: 0, h: 0, text: DEFAULT_TEXT[kind] ?? "", ...look,
    color: kind === "highlight" ? HIGHLIGHT : look.color,
    ...at,
  };
}

let ruler: CanvasRenderingContext2D | null = null;

/** Text boxes always hug their text. */
export function fitText(item: Item): Item {
  if (item.kind !== "text") return item;
  ruler ??= document.createElement("canvas").getContext("2d")!;
  ruler.font = `${item.bold ? "bold " : ""}${item.size}px Helvetica, Arial, system-ui, sans-serif`;
  const lines = item.text.split("\n");
  return { ...item, w: Math.max(item.size, ...lines.map((l) => ruler!.measureText(l).width)), h: lines.length * item.size * LINE_HEIGHT };
}

/** Absolute points → box plus 0..1 points. */
export function strokeBox(points: [number, number][]): Pick<Item, "x" | "y" | "w" | "h" | "points"> {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(1, Math.max(...xs) - x), Math.max(1, Math.max(...ys) - y)];
  return { x, y, w, h, points: points.map(([a, b]) => [(a - x) / w, (b - y) / h]) };
}
