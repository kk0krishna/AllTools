"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, FileText, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { friendlyPdfError, getPageCount } from "../engine";
import { PDF, type Field, type FieldValue, type Opts, type ToolDef, type ToolResult } from "../types";
import { DropZone, ErrorNote, Results, accepts, formatSize } from "./parts";

interface Picked {
  id: number;
  file: File;
  pages?: number;
}

const optsOf = (v: Record<string, FieldValue>): Opts => ({
  str: (k) => (v[k] == null ? "" : String(v[k])),
  num: (k) => Number(v[k]),
  bool: (k) => v[k] === true,
  file: (k) => (v[k] instanceof File ? v[k] : null),
});

const EMPTY: Partial<Record<Field["type"], FieldValue>> = { checkbox: false, file: null, color: "#000000" };
const defaults = (fields: Field[]) => Object.fromEntries(fields.map((f) => [f.key, f.value ?? EMPTY[f.type] ?? ""]));

function FieldInput({ field, value, onChange }: { field: Field; value: FieldValue; onChange: (v: FieldValue) => void }) {
  const id = `pdf-${field.key}`;
  const box = "w-full rounded-lg border bg-background px-3 text-sm";
  if (field.type === "checkbox") {
    return (
      <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
        <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-primary" /> {field.label}
      </label>
    );
  }
  const text = typeof value === "string" || typeof value === "number" ? value : "";
  const control = () => {
    switch (field.type) {
      case "select":
        return <select id={id} className={`${box} h-10`} value={text} onChange={(e) => onChange(e.target.value)}>{field.options?.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>;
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
  return (
    <div className={`space-y-1.5 ${field.wide ? "sm:col-span-2" : ""}`}>
      <label htmlFor={id} className="text-sm font-medium">{field.label}{field.type === "range" && `: ${text}`}</label>
      {control()}
      {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
    </div>
  );
}

let nextId = 0;

/** Standard flow for every non-interactive tool: choose files, set options, run, download. */
export function ToolRunner({ tool }: { tool: ToolDef }) {
  const fields = tool.fields ?? [];
  const [files, setFiles] = useState<Picked[]>([]);
  const [values, setValues] = useState<Record<string, FieldValue>>(() => defaults(fields));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ToolResult | null>(null);
  const opts = optsOf(values);
  const shown = fields.filter((f) => !f.show || f.show(opts));
  const countPages = tool.accept === PDF && !tool.raw;

  const addFiles = async (list: File[]) => {
    const good = list.filter((f) => accepts(f, tool.accept!)).slice(0, tool.multi ? undefined : 1);
    const skipped = tool.multi ? list.length - good.length : good.length ? 0 : list.length;
    setError(skipped ? `Skipped ${skipped} file(s) of the wrong type.` : "");
    if (good.length === 0) return;
    const picked: Picked[] = good.map((file) => ({ id: ++nextId, file }));
    setFiles((prev) => (tool.multi ? [...prev, ...picked] : picked));
    setResult(null);
    for (const p of picked) {
      try {
        if (countPages) {
          const pages = await getPageCount(p.file);
          setFiles((prev) => prev.map((f) => (f.id === p.id ? { ...f, pages } : f)));
        }
        if (tool.prefill && p === picked[0]) {
          const loaded = await tool.prefill(p.file);
          setValues((v) => ({ ...v, ...loaded }));
        }
      } catch (e) {
        setFiles((prev) => prev.filter((f) => f.id !== p.id));
        setError(`${p.file.name}: ${friendlyPdfError(e)}`);
      }
    }
  };
  const move = (i: number, j: number) => setFiles((prev) => {
    const next = [...prev];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  const run = async () => {
    setError("");
    setResult(null);
    setBusy("Working…");
    try {
      setResult(await tool.run!(files.map((f) => f.file), opts, setBusy));
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setBusy("");
    }
  };
  const reset = () => {
    setFiles([]);
    setResult(null);
    setError("");
    setValues(defaults(fields));
  };

  const min = tool.accept ? (tool.minFiles ?? 1) : 0;
  const missing = shown.find((f) => f.required && (f.type === "file" ? !opts.file(f.key) : !opts.str(f.key).trim()));
  const blocked = files.length < min || Boolean(missing) || (countPages && files.some((f) => f.pages === undefined));
  return (
    <div className="space-y-5">
      {tool.accept && <DropZone accept={tool.accept} multi={Boolean(tool.multi)} compact={files.length > 0} onFiles={(f) => void addFiles(f)} />}
      {files.length > 0 && (
        <ul className="divide-y rounded-xl border bg-card">
          {files.map((f, i) => (
            <li key={f.id} className="flex items-center gap-2 px-3 py-2.5 text-sm">
              <FileText className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate font-medium">{f.file.name}</span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatSize(f.file.size)}{f.pages !== undefined && ` · ${f.pages} page${f.pages === 1 ? "" : "s"}`}</span>
              {tool.multi && files.length > 1 && (
                <>
                  <Button size="icon-sm" variant="ghost" aria-label={`Move ${f.file.name} up`} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Move ${f.file.name} down`} disabled={i === files.length - 1} onClick={() => move(i, i + 1)}><ArrowDown /></Button>
                </>
              )}
              <Button size="icon-sm" variant="ghost" aria-label={`Remove ${f.file.name}`} onClick={() => { setFiles(files.filter((x) => x.id !== f.id)); setResult(null); }}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
      <ErrorNote>{error}</ErrorNote>
      {files.length >= Math.min(1, min) && (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!blocked && !busy) void run();
          }}
        >
          {shown.length > 0 && (
            <div className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 sm:p-5">
              {shown.map((f) => <FieldInput key={f.key} field={f} value={values[f.key]} onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))} />)}
            </div>
          )}
          <Button type="submit" disabled={blocked || Boolean(busy)} className="h-12 w-full text-base font-semibold">
            {busy ? <><Loader2 className="animate-spin" /> {busy}</> : files.length < min ? `Add at least ${min} files` : missing ? `Fill in: ${missing.label}` : tool.title}
          </Button>
        </form>
      )}
      {result && <Results result={result} onReset={reset} />}
    </div>
  );
}
