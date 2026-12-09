"use client";

import { useEffect, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { FormValues } from "./model";

interface Widget {
  id: string;
  name: string;
  type: "text" | "check" | "radio" | "choice";
  multiline: boolean;
  options: { value: string; label: string }[];
  initial: string | boolean;
  button: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface RawWidget {
  id: string;
  subtype: string;
  fieldType?: string;
  fieldName?: string;
  fieldValue?: string | string[] | null;
  readOnly?: boolean;
  hidden?: boolean;
  multiLine?: boolean;
  checkBox?: boolean;
  radioButton?: boolean;
  exportValue?: string;
  buttonValue?: string;
  options?: { exportValue: string; displayValue: string }[];
  rect: number[];
}

function toWidget(a: RawWidget, convert: (x: number, y: number) => number[]): Widget[] {
  if (a.subtype !== "Widget" || !a.fieldName || a.readOnly || a.hidden) return [];
  const type = a.fieldType === "Tx" ? "text" : a.fieldType === "Ch" ? "choice" : a.checkBox ? "check" : a.radioButton ? "radio" : null;
  if (!type) return []; // push buttons and signature fields
  const [x1, y1] = convert(a.rect[0], a.rect[1]);
  const [x2, y2] = convert(a.rect[2], a.rect[3]);
  const value = Array.isArray(a.fieldValue) ? (a.fieldValue[0] ?? "") : (a.fieldValue ?? "");
  return [{
    id: a.id, name: a.fieldName, type, multiline: Boolean(a.multiLine), button: a.buttonValue ?? "",
    options: (a.options ?? []).map((o) => ({ value: o.exportValue, label: o.displayValue })),
    initial: type === "check" ? Boolean(value) && value !== "Off" : value,
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
  }];
}

/** Real inputs laid over the PDF's own form fields. */
export function FormLayer({ doc, index, values, onChange }: {
  doc: PDFDocumentProxy;
  index: number;
  values: FormValues;
  onChange: (name: string, value: string | boolean) => void;
}) {
  const [state, setState] = useState<{ index: number; widgets: Widget[] }>({ index: -1, widgets: [] });
  useEffect(() => {
    let alive = true;
    void (async () => {
      const page = await doc.getPage(index + 1);
      const view = page.getViewport({ scale: 1 });
      const raw = (await page.getAnnotations()) as RawWidget[];
      if (alive) setState({ index, widgets: raw.flatMap((a) => toWidget(a, (x, y) => view.convertToViewportPoint(x, y))) });
    })().catch(() => {}); // the document was closed meanwhile
    return () => {
      alive = false;
    };
  }, [doc, index]);

  if (state.index !== index) return null;
  return state.widgets.map((w) => {
    const value = values[w.name] ?? w.initial;
    const style = { position: "absolute" as const, left: w.x, top: w.y, width: w.w, height: w.h, fontSize: Math.min(12, w.h * 0.65) };
    const cls = "m-0 border border-blue-500/60 bg-blue-50 px-0.5 py-0 leading-tight text-black outline-none focus:border-blue-700 focus:bg-white";
    if (w.type === "check") return <input key={w.id} type="checkbox" aria-label={w.name} style={style} checked={Boolean(value)} onChange={(e) => onChange(w.name, e.target.checked)} className="m-0 accent-blue-700" />;
    if (w.type === "radio") return <input key={w.id} type="radio" name={w.name} aria-label={`${w.name}: ${w.button}`} style={style} checked={value === w.button} onChange={() => onChange(w.name, w.button)} className="m-0 accent-blue-700" />;
    if (w.type === "choice") {
      return (
        <select key={w.id} aria-label={w.name} style={style} value={String(value)} onChange={(e) => onChange(w.name, e.target.value)} className={cls}>
          <option value="" />
          {w.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    }
    return w.multiline
      ? <textarea key={w.id} aria-label={w.name} style={{ ...style, fontSize: 10 }} value={String(value)} onChange={(e) => onChange(w.name, e.target.value)} className={`${cls} resize-none`} />
      : <input key={w.id} type="text" aria-label={w.name} style={style} value={String(value)} onChange={(e) => onChange(w.name, e.target.value)} className={cls} />;
  });
}
