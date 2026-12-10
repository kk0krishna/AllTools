"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Copy, Download, Eye, RotateCcw, Share2 } from "lucide-react";
import { saveAs } from "file-saver";
import { Button } from "@/components/ui/button";
import type { OutputFile } from "../engine";
import type { ToolResult } from "../types";
import { useHandoff } from "./handoff";
import { ACTION, PANEL, formatSize } from "./parts";
import { FileThumb, Preview, canPreview } from "./preview";

/** Different results can share a name (two files called scan.pdf); a ZIP would keep only one. */
function uniqueNames(files: OutputFile[]): File[] {
  const used = new Set<string>();
  return files.map(({ name, blob }) => {
    let unique = name;
    for (let n = 2; used.has(unique.toLowerCase()); n++) unique = name.replace(/(\.[^.]+)?$/, ` (${n})$1`);
    used.add(unique.toLowerCase());
    return new File([blob], unique, { type: blob.type });
  });
}

async function downloadAll(files: File[]) {
  if (files.length === 1) return saveAs(files[0], files[0].name);
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  files.forEach((f) => zip.file(f.name, f));
  saveAs(await zip.generateAsync({ type: "blob" }), "pdf-toolkit.zip");
}

const NEXT_STEPS: [id: string, label: string][] = [
  ["bookmarks", "Bookmarks"], ["compress", "Compress"], ["merge", "Merge"], ["edit", "Edit"], ["sign", "Sign"], ["assemble", "Arrange pages"], ["numbers", "Page numbers"], ["protect", "Protect"], ["split", "Split"], ["view", "Reader"],
];
const ONE_FILE = new Set(["edit", "sign", "split", "bookmarks", "view"]);
const MAX_THUMBS = 12;

/** What a tool shows when it is done: the files, what to do with them, and where to go next. */
export function Results({ result, onReset, onBack }: { result: ToolResult; onReset?: () => void; onBack?: () => void }) {
  const { id, open } = useHandoff();
  const files = useMemo(() => uniqueNames(result.files ?? []), [result]);
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState<File | null>(null);
  const frame = useRef<HTMLElement>(null);
  useEffect(() => {
    void frame.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); // newer browsers return a promise
  }, [result]);

  const single = files.length === 1;
  const canShare = files.length > 0 && navigator.canShare?.({ files });
  // A file that was just locked cannot be opened by the other tools
  const next = files.length > 0 && id !== "protect" && files.every((f) => f.type.startsWith("application/pdf"))
    ? NEXT_STEPS.filter(([to]) => to !== id && (single || !ONE_FILE.has(to)))
    : [];
  return (
    <section ref={frame} aria-live="polite" className={`${PANEL} scroll-mt-20`}>
      <div className="space-y-6 rounded-lg border bg-card px-4 py-8 sm:px-8">
        {files.length > 0 && (
          <p className="flex items-center justify-center gap-2.5 text-center text-2xl font-semibold">
            <CheckCircle2 className="size-7 shrink-0 text-ok" /> {single ? "Your file is ready" : `Your ${files.length} files are ready`}
          </p>
        )}
        {files.length > 0 && files.length <= MAX_THUMBS && (
          <ul className="flex flex-wrap justify-center gap-4">
            {files.map((f) => (
              <li key={f.name} className={single ? "w-60" : "w-36"}>
                <button type="button" disabled={!canPreview(f)} onClick={() => setShown(f)} aria-label={`Preview ${f.name}`} className={`flex w-full items-center justify-center rounded-lg bg-muted/60 p-3 transition-colors enabled:hover:bg-muted ${single ? "h-64" : "h-40"}`}><FileThumb file={f} /></button>
                <p className="mt-2 truncate text-center text-sm font-medium" title={f.name}>{f.name}</p>
                <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                  {formatSize(f.size)}
                  {!single && <Button size="icon-sm" variant="ghost" onClick={() => saveAs(f, f.name)} aria-label={`Download ${f.name}`}><Download /></Button>}
                </p>
              </li>
            ))}
          </ul>
        )}
        {files.length > MAX_THUMBS && (
          <ul className="mx-auto max-h-80 max-w-2xl divide-y overflow-y-auto rounded-lg border">
            {files.map((f) => (
              <li key={f.name} className="flex items-center gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatSize(f.size)}</span>
                {canPreview(f) && <Button size="icon-sm" variant="ghost" onClick={() => setShown(f)} aria-label={`Preview ${f.name}`}><Eye /></Button>}
                <Button size="icon-sm" variant="ghost" onClick={() => saveAs(f, f.name)} aria-label={`Download ${f.name}`}><Download /></Button>
              </li>
            ))}
          </ul>
        )}
        {result.notes && result.notes.length > 0 && <ul className="mx-auto max-w-2xl space-y-1 text-center text-sm text-muted-foreground">{result.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
        {result.report && (
          <div className="space-y-2">
            <pre className="max-h-[32rem] overflow-auto rounded-lg border bg-muted/40 p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap">{result.report}</pre>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(result.report ?? "");
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              <Copy /> {copied ? "Copied" : "Copy text"}
            </Button>
          </div>
        )}
        {files.length > 0 && (
          <div className="flex justify-center">
            <Button className={ACTION} onClick={() => downloadAll(files)}><Download className="size-5" /> {single ? "Download" : "Download all (ZIP)"}</Button>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {single && canPreview(files[0]) && <Button variant="outline" onClick={() => setShown(files[0])}><Eye /> Preview</Button>}
          {/* Closing the share sheet rejects too; that is not an error */}
          {canShare && <Button variant="outline" onClick={() => navigator.share({ files }).catch(() => {})}><Share2 /> Share</Button>}
          {onBack && <Button variant="outline" onClick={onBack}><ArrowLeft /> Go back</Button>}
          {onReset && <Button variant="outline" onClick={onReset}><RotateCcw /> New file</Button>}
        </div>
        {next.length > 0 && (
          <div className="space-y-2 border-t pt-5 text-center">
            <p className="text-sm text-muted-foreground">Continue with {single ? "this file" : "these files"}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {next.map(([to, label]) => <button key={to} type="button" onClick={() => open(to, files)} className="rounded-full border px-4 py-1.5 text-sm transition-colors hover:bg-muted">{label}</button>)}
            </div>
          </div>
        )}
      </div>
      {shown && <Preview file={shown} onClose={() => setShown(null)} />}
    </section>
  );
}
