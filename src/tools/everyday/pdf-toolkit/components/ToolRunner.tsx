"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownAZ, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { friendlyPdfError, getPageCount } from "../engine";
import { PDF, type Field, type FieldValue, type Opts, type ToolDef, type ToolResult } from "../types";
import { FieldInput } from "./FieldInput";
import { CARD_HEIGHT, CARD_WIDTH, FileCard, type Picked } from "./FileCard";
import { useHandoff } from "./handoff";
import { ACTION, ActionBar, AddTile, DropZone, ErrorNote, FileBox, accepts } from "./parts";
import { Results } from "./Results";

const optsOf = (v: Record<string, FieldValue>): Opts => ({
  str: (k) => (v[k] == null ? "" : String(v[k])),
  num: (k) => Number(v[k]),
  bool: (k) => v[k] === true,
  file: (k) => (v[k] instanceof File ? v[k] : null),
});

const EMPTY: Partial<Record<Field["type"], FieldValue>> = { checkbox: false, file: null, color: "#000000" };
const defaults = (fields: Field[]) => Object.fromEntries(fields.map((f) => [f.key, f.value ?? EMPTY[f.type] ?? ""]));

/** Run a one-file tool on each file. One bad file does not cost the others. */
async function runEach(tool: ToolDef, files: File[], opts: Opts, progress: (s: string) => void): Promise<ToolResult> {
  const done: ToolResult[] = [];
  const failed: string[] = [];
  for (const [i, file] of files.entries()) {
    const prefix = files.length > 1 ? `File ${i + 1} of ${files.length}: ` : "";
    if (prefix) progress(`${prefix}working…`);
    try {
      const made = await tool.run!([file], opts, (s) => progress(prefix + s));
      done.push(prefix && made.report ? { ...made, report: `${file.name}\n\n${made.report}` } : made);
    } catch (e) {
      if (files.length === 1) throw e;
      failed.push(`${file.name}: ${friendlyPdfError(e)}`);
    }
  }
  if (done.length === 0) throw new Error(failed.join("\n"));
  return {
    files: done.flatMap((d) => d.files ?? []),
    report: done.flatMap((d) => d.report ?? []).join("\n\n\n"),
    notes: [...done.flatMap((d) => d.notes ?? []), ...failed.map((f) => `Not done: ${f}`)],
  };
}

let nextId = 0;

/** Standard flow for every non-interactive tool: files in a tray, options below, one button, then the result screen. */
export function ToolRunner({ tool }: { tool: ToolDef }) {
  const handoff = useHandoff();
  const fields = tool.fields ?? [];
  const [files, setFiles] = useState<Picked[]>([]);
  const [values, setValues] = useState<Record<string, FieldValue>>(() => defaults(fields));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ToolResult | null>(null);
  const opts = optsOf(values);
  const shown = fields.filter((f) => !f.show || f.show(opts));
  const countPages = tool.accept === PDF && !tool.raw;
  // One-file tools take many files too and repeat the job, unless the options describe one particular file
  const many = Boolean(tool.multi) || (!tool.prefill && !fields.some((f) => f.type === "pages" && f.required));

  const addFiles = async (list: File[]) => {
    const good = list.filter((f) => accepts(f, tool.accept!)).slice(0, many ? undefined : 1);
    const skipped = many ? list.length - good.length : good.length ? 0 : list.length;
    setError(skipped ? `Skipped ${skipped} file(s) of the wrong type.` : "");
    if (good.length === 0) return;
    const picked: Picked[] = good.map((file) => ({ id: ++nextId, file }));
    setFiles((prev) => (many ? [...prev, ...picked] : picked));
    // Page numbers chosen for the previous file mean nothing in this one
    if (!many) setValues((v) => ({ ...v, ...Object.fromEntries(fields.filter((f) => f.type === "pages").map((f) => [f.key, ""])) }));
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

  // Files handed over by another tool. The ref keeps React's development double-run from adding them twice.
  const taken = useRef(false);
  useEffect(() => {
    if (taken.current || !tool.accept || handoff.files.length === 0) return;
    taken.current = true;
    void addFiles(handoff.files);
    // Only once, when the tool opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const move = (from: number, to: number) => {
    if (from < 0 || from === to) return;
    const next = [...files];
    const [f] = next.splice(from, 1);
    next.splice(to, 0, f);
    setFiles(next);
  };
  const run = async () => {
    setError("");
    setBusy("Working…");
    try {
      const list = files.map((f) => f.file);
      setResult(await (tool.multi || !tool.accept ? tool.run!(list, opts, setBusy) : runEach(tool, list, opts, setBusy)));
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
  const only = files.length === 1 && countPages && files[0].pages !== undefined ? files[0] : undefined;
  const todo = files.length < min ? `Add at least ${min} files` : missing ? (missing.type === "pages" ? "Choose pages first" : `Fill in: ${missing.label}`) : tool.title;

  if (result) return <Results result={result} onReset={reset} onBack={() => setResult(null)} />;
  if (busy) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 rounded-xl border bg-card px-4 py-20 text-center">
        <Loader2 className="size-10 animate-spin text-primary" />
        <p className="text-lg font-medium">{busy}</p>
        <p className="text-sm text-muted-foreground">This happens on your device. Keep this tab open.</p>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {tool.accept && files.length === 0 && <DropZone accept={tool.accept} multi={many} onFiles={(f) => void addFiles(f)} />}
      {tool.accept && files.length > 0 && (
        <FileBox onFiles={(f) => void addFiles(f)} className="space-y-4 p-3 sm:p-5">
          {(files.length > 1 || tool.detail) && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="mr-auto">{files.length} file{files.length === 1 ? "" : "s"}{tool.multi && files.length > 1 && ". Drag to change the order."}</span>
              {tool.multi && files.length > 1 && <Button type="button" size="sm" variant="ghost" onClick={() => setFiles([...files].sort((a, b) => a.file.name.localeCompare(b.file.name, undefined, { numeric: true })))}><ArrowDownAZ /> Sort by name</Button>}
              {files.length > 1 && <Button type="button" size="sm" variant="ghost" onClick={reset}><Trash2 /> Remove all</Button>}
              {tool.detail && <Button type="button" size="sm" variant="outline" onClick={() => handoff.open(tool.detail!.id, files.map((f) => f.file))}>{tool.detail.label}</Button>}
            </div>
          )}
          <ul className="flex flex-wrap justify-center gap-4">
            {files.map((f, i) => (
              <FileCard
                key={f.id}
                picked={f}
                index={i}
                count={files.length}
                sortable={Boolean(tool.multi)}
                loading={countPages && f.pages === undefined}
                onMove={(to) => move(i, to)}
                onDropCard={(id) => move(files.findIndex((x) => x.id === id), i)}
                onRemove={() => setFiles(files.filter((x) => x.id !== f.id))}
              />
            ))}
            {many && <li className={CARD_WIDTH}><AddTile accept={tool.accept} onFiles={(f) => void addFiles(f)} height={CARD_HEIGHT} /></li>}
          </ul>
        </FileBox>
      )}
      <ErrorNote>{error}</ErrorNote>
      {files.length >= Math.min(1, min) && (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!blocked) void run();
          }}
        >
          {shown.length > 0 && (
            <div className="grid gap-5 rounded-xl border bg-card p-4 sm:grid-cols-2 sm:p-5">
              {shown.map((f) => <FieldInput key={`${f.key}-${only?.id}`} field={f} opts={opts} file={only?.file} value={values[f.key]} onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))} />)}
            </div>
          )}
          <ActionBar><Button type="submit" disabled={blocked} className={ACTION}>{todo}</Button></ActionBar>
        </form>
      )}
    </div>
  );
}
