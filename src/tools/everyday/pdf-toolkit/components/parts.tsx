"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import { FolderOpen, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";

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

/** A label that opens the file picker. */
export function PickFiles({ accept, multi, onFiles, className, children }: { accept: string; multi: boolean; onFiles: (files: File[]) => void; className: string; children: ReactNode }) {
  return (
    <label className={`relative cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-ring ${className}`}>
      {children}
      <input
        type="file"
        className="sr-only"
        multiple={multi}
        accept={accept}
        onChange={(e) => {
          if (e.target.files?.length) onFiles(Array.from(e.target.files));
          e.target.value = "";
        }}
      />
    </label>
  );
}

export const PANEL = "relative rounded-xl bg-linear-to-br from-primary/5 via-primary/15 to-primary/5 p-2 sm:p-3";

/** The dashed box of every tool. Files can be dropped on it at any time, empty or full. */
export function FileBox({ onFiles, children, className = "" }: { onFiles: (files: File[]) => void; children: ReactNode; className?: string }) {
  const [over, setOver] = useState(false);
  const isFileDrag = (e: DragEvent) => e.dataTransfer.types.includes("Files"); // not a card being reordered
  return (
    <div
      className={PANEL}
      onDragOver={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
      onDrop={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files.length) onFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <div className={`rounded-lg border-2 border-dashed ${over ? "border-primary" : "border-primary/35"} ${className}`}>{children}</div>
      {over && <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-lg bg-background/85 text-2xl font-semibold sm:inset-3">Drop here</div>}
    </div>
  );
}

/** The big "Choose file" area every tool starts with. */
export function DropZone({ accept, multi, onFiles, compact, hint }: {
  accept: string;
  multi: boolean;
  onFiles: (files: File[]) => void;
  compact?: boolean;
  hint?: string;
}) {
  return (
    <FileBox onFiles={onFiles} className={`text-center ${compact ? "p-4" : "px-4 py-12 sm:py-16"}`}>
      <PickFiles
        accept={accept}
        multi={multi}
        onFiles={onFiles}
        className={`inline-flex items-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground transition-colors hover:bg-primary/85 ${compact ? "px-4 py-2 text-sm" : "px-8 py-3.5 text-lg"}`}
      >
        <FolderOpen className={compact ? "size-4" : "size-5"} />
        {multi ? (compact ? "Add more files" : "Choose files") : compact ? "Choose another file" : "Choose file"}
      </PickFiles>
      {!compact && (
        <p className="mt-3 text-sm text-muted-foreground">{hint ?? `… or drop ${multi ? "files" : "a file"} here`}</p>
      )}
    </FileBox>
  );
}

/** The last tile of a tray. */
export function AddTile({ accept, onFiles, height }: { accept: string; onFiles: (files: File[]) => void; height: number }) {
  return (
    <PickFiles accept={accept} multi onFiles={onFiles} className="block rounded-lg border-2 border-dashed border-primary/35 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
      <span className="flex flex-col items-center justify-center gap-2" style={{ height: height - 4 }}><Plus className="size-8" strokeWidth={1.5} /> Add files</span>
    </PickFiles>
  );
}

/** Holds the one big button of a tool. It stays in reach while long page lists scroll. */
export function ActionBar({ children }: { children: ReactNode }) {
  return <div className="pointer-events-none sticky bottom-4 z-30 flex flex-wrap justify-center gap-3 *:pointer-events-auto">{children}</div>;
}
export const ACTION = "h-14 rounded-full px-10 text-lg font-semibold shadow-lg";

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
