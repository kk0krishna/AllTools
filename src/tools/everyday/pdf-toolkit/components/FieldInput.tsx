"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { Field, FieldValue, Opts } from "../types";
import { PagePicker } from "./PagePicker";

/** Up to this many choices are shown as buttons instead of a drop-down. */
const MAX_PILLS = 6;

function Pills({ name, label, options, value, onChange }: { name: string; label: string; options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, text]) => (
        <label key={v} className="relative cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring">
          <input type="radio" name={name} className="sr-only" checked={value === v} onChange={() => onChange(v)} /> {text}
        </label>
      ))}
    </div>
  );
}

export function FieldInput({ field, value, onChange, file, opts }: {
  field: Field;
  value: FieldValue;
  onChange: (v: FieldValue) => void;
  /** Set when exactly one PDF is loaded, so its pages can be shown. */
  file?: File;
  opts: Opts;
}) {
  const id = `pdf-${field.key}`;
  const box = "w-full rounded-lg border bg-background px-3 text-sm";
  const text = typeof value === "string" || typeof value === "number" ? value : "";
  const [choosing, setChoosing] = useState(text !== "");
  if (field.type === "checkbox") {
    return (
      <label className="flex items-center gap-2.5 text-sm font-medium sm:col-span-2">
        <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="size-4 shrink-0 accent-primary" /> {field.label}
      </label>
    );
  }
  const pills = field.type === "select" && field.options!.length <= MAX_PILLS;
  const pages = field.type === "pages" && file;
  const control = () => {
    switch (field.type) {
      case "select":
        if (pills) return <Pills name={id} label={field.label} options={field.options!} value={String(text)} onChange={onChange} />;
        return <select id={id} className={`${box} h-10`} value={text} onChange={(e) => onChange(e.target.value)}>{field.options?.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>;
      case "pages": {
        if (!file) return <Input id={id} className="h-10" autoComplete="off" value={text} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />;
        const picker = <PagePicker file={file} id={id} value={String(text)} onChange={onChange} pick={field.pick ?? "some"} turn={field.turn?.(opts)} placeholder={field.placeholder} />;
        if (field.required || field.turn) return picker;
        const choose = (mode: string) => {
          setChoosing(mode === "some");
          if (mode === "all") onChange("");
        };
        return (
          <div className="space-y-3">
            <Pills name={`${id}-mode`} label={field.label} options={[["all", "All pages"], ["some", "Choose pages"]]} value={choosing ? "some" : "all"} onChange={choose} />
            {choosing && picker}
          </div>
        );
      }
      case "textarea":
        return <textarea id={id} rows={5} className={`${box} py-2`} value={text} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />;
      case "range":
        return <input id={id} type="range" min={field.min} max={field.max} step={field.step ?? 1} value={text} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary" />;
      case "number":
        return <Input id={id} type="number" className="h-10" min={field.min} max={field.max} step={field.step} value={text} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} />;
      case "color":
        return <input id={id} type="color" value={text} onChange={(e) => onChange(e.target.value)} className="block h-10 w-16 rounded-lg border" />;
      case "file":
        return <Input id={id} type="file" className="h-10" accept={field.accept} onChange={(e) => onChange(e.target.files?.[0] ?? null)} />;
      default:
        return <Input id={id} type={field.type} className="h-10" autoComplete={field.type === "password" ? "new-password" : "off"} value={text} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />;
    }
  };
  const heading = `${pages && field.turn ? "Pages (none chosen = all)" : field.label}${field.type === "range" ? `: ${text}` : ""}`;
  return (
    <div className={`min-w-0 space-y-2 ${field.wide || pills ? "sm:col-span-2" : ""}`}>
      {pills || pages ? <p className="text-sm font-medium">{heading}</p> : <label htmlFor={id} className="text-sm font-medium">{heading}</label>}
      {control()}
      {field.hint && !pages && <p className="text-xs text-muted-foreground">{field.hint}</p>}
    </div>
  );
}
