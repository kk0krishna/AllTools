"use client";

import { useId, useState, type ReactNode } from "react";
import { CheckCircle2, Copy, Download, FolderOpen, RotateCcw, ShieldCheck, X } from "lucide-react";
import { saveAs } from "file-saver";
import { Button } from "@/components/ui/button";
import type { OutputFile } from "../engine";
import type { ToolResult } from "../types";

export const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Does the file fit an `accept` string such as "application/pdf,.pdf"? */
export function accepts(file: File, accept: string): boolean {
  const name = file.name.toLowerCase();
  return accept.split(",").some((raw) => {
    const a = raw.trim().toLowerCase();
    if (a.startsWith(".")) return name.endsWith(a);
    return a.endsWith("/*") ? file.type.startsWith(a.slice(0, -1)) : file.type === a;
  });
}

/** The big "Choose file" area every tool starts with. */
export function DropZone({ accept, multi, onFiles, compact, hint }: {
  accept: string;
  multi: boolean;
  onFiles: (files: File[]) => void;
  compact?: boolean;
  hint?: string;
}) {
  const [over, setOver] = useState(false);
  const id = useId();
  const take = (list: FileList | null) => list && list.length > 0 && onFiles(Array.from(list));
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files);
      }}
      className={`rounded-xl border-2 border-dashed text-center transition-colors ${compact ? "p-4" : "px-4 py-12 sm:py-16"} ${over ? "border-primary bg-primary/10" : "border-border bg-muted/40"}`}
    >
      <label
        htmlFor={id}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground transition-colors hover:bg-primary/85 has-focus-visible:ring-3 has-focus-visible:ring-ring ${compact ? "px-4 py-2 text-sm" : "px-8 py-3.5 text-lg"}`}
      >
        <FolderOpen className={compact ? "size-4" : "size-5"} />
        {multi ? (compact ? "Add more files" : "Choose files") : compact ? "Choose another file" : "Choose file"}
        <input
          id={id}
          type="file"
          className="sr-only"
          multiple={multi}
          accept={accept}
          onChange={(e) => {
            take(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {!compact && (
        <>
          <p className="mt-3 text-sm text-muted-foreground">{hint ?? `… or drop ${multi ? "files" : "a file"} here`}</p>
          <p className="mt-6 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-4" /> Files stay on your device. Nothing is uploaded.
          </p>
        </>
      )}
    </div>
  );
}

async function downloadAll(files: OutputFile[]) {
  if (files.length === 1) return saveAs(files[0].blob, files[0].name);
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  files.forEach((f) => zip.file(f.name, f.blob));
  saveAs(await zip.generateAsync({ type: "blob" }), "pdf-toolkit.zip");
}

export function Results({ result, onReset }: { result: ToolResult; onReset?: () => void }) {
  const files = result.files ?? [];
  const [copied, setCopied] = useState(false);
  const preview = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  return (
    <section aria-live="polite" className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      {files.length > 0 && (
        <>
          <p className="flex items-center gap-2 text-lg font-semibold">
            <CheckCircle2 className="size-5 text-ok" /> Done: {files.length} file{files.length === 1 ? "" : "s"} ready
          </p>
          <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatSize(f.blob.size)}</span>
                {/^(application\/pdf|image\/(png|jpeg)|text\/plain)/.test(f.blob.type) && (
                  <Button size="sm" variant="ghost" onClick={() => preview(f.blob)}>View</Button>
                )}
                <Button size="icon-sm" variant="ghost" onClick={() => saveAs(f.blob, f.name)} aria-label={`Download ${f.name}`}>
                  <Download />
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      {result.report && (
        <div className="space-y-2">
          <pre className="max-h-[28rem] overflow-auto rounded-lg border bg-muted/40 p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap">{result.report}</pre>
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
      <div className="flex flex-wrap gap-2">
        {files.length > 0 && (
          <Button className="h-11 flex-1 text-base" onClick={() => downloadAll(files)}>
            <Download /> {files.length === 1 ? "Download" : "Download all as ZIP"}
          </Button>
        )}
        {onReset && (
          <Button variant="outline" className="h-11" onClick={onReset}>
            <RotateCcw /> Start over
          </Button>
        )}
      </div>
    </section>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="rounded-lg border border-alarm/30 bg-alarm/10 px-3 py-2 text-sm font-medium text-alarm">{children}</p>
  ) : null;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border bg-background p-4 shadow-xl sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close" autoFocus><X /></Button>
        </div>
        {children}
      </div>
    </div>
  );
}
