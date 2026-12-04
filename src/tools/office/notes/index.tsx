"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent } from "@tiptap/react";
import { Pin, PinOff, Plus, Search, Trash2, Download, Upload, FileCode2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RichToolbar, useRichEditor } from "../shared/RichTextEditor";
import { downloadBlob, loadJson, safeFileName, saveJson } from "../shared/storage";

const STORAGE_KEY = "toolverse.office.notes";
const SAVE_DELAY_MS = 400;

interface Note { id: string; title: string; html: string; text: string; pinned: boolean; updatedAt: string }

const newNote = (): Note => ({
  id: Math.random().toString(36).slice(2, 10), title: "", html: "<p></p>", text: "", pinned: false,
  updatedAt: new Date().toISOString(),
});

const WELCOME: Note = {
  ...newNote(),
  title: "Welcome to Notes",
  html: "<h2>Welcome to Notes</h2><p>Notes save in this browser as you type. Pin the ones you need often, search across all of them, and download a backup file to move them to another device.</p>",
  text: "Welcome to Notes",
};

/** Accepts only well-formed note objects from storage or a backup file. */
function isNote(x: unknown): x is Note {
  const n = x as Note;
  return !!n && typeof n.id === "string" && typeof n.html === "string" && typeof n.title === "string";
}

const titleFrom = (text: string) => text.trim().split("\n")[0]?.slice(0, 80) ?? "";

export function NotesApp() {
  const [notes, setNotes] = useState<Note[]>(() => {
    const saved = loadJson<unknown>(STORAGE_KEY, null);
    return Array.isArray(saved) && saved.length && saved.every(isNote) ? saved : [WELCOME];
  });
  const [activeId, setActiveId] = useState(notes[0].id);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Saved on this device");
  const activeRef = useRef(activeId);
  const restoreInput = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setStatus(saveJson(STORAGE_KEY, notes) ? "Saved on this device" : "Not saved: browser storage is full. Download a backup.");
    }, SAVE_DELAY_MS);
  }, [notes]);

  const active = notes.find((n) => n.id === activeId) ?? notes[0];

  const editor = useRichEditor(active.html, (html, text) => {
    const id = activeRef.current;
    setNotes((all) => all.map((n) => (n.id === id ? { ...n, html, text, title: titleFrom(text), updatedAt: new Date().toISOString() } : n)));
  }, "Note body");

  const select = (note: Note) => {
    activeRef.current = note.id;
    setActiveId(note.id);
    editor?.commands.setContent(note.html, { emitUpdate: false });
  };

  const create = () => {
    const note = newNote();
    setNotes((all) => [note, ...all]);
    select(note);
    editor?.commands.focus();
  };

  const remove = (id: string) => {
    const note = notes.find((n) => n.id === id);
    if (!note || !window.confirm(`Delete “${note.title || "Untitled"}”? This cannot be undone.`)) return;
    const rest = notes.filter((n) => n.id !== id);
    const next = rest.length ? rest : [newNote()];
    setNotes(next);
    if (id === activeRef.current) select(next[0]);
  };

  const togglePin = (id: string) => setNotes((all) => all.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)));

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.text.toLowerCase().includes(q))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [notes, query]);

  const backup = () => downloadBlob(
    new Blob([JSON.stringify(notes, null, 2)], { type: "application/json" }),
    `notes-backup-${new Date().toISOString().slice(0, 10)}.json`,
  );

  const restore = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!Array.isArray(data) || !data.every(isNote)) throw new Error("not a notes backup");
      const known = new Set(notes.map((n) => n.id));
      const incoming: Note[] = data
        .filter((n) => !known.has(n.id))
        .map((n) => ({
          ...newNote(), id: n.id, title: n.title, html: n.html,
          text: typeof n.text === "string" ? n.text : n.title,
          pinned: n.pinned === true,
          updatedAt: typeof n.updatedAt === "string" ? n.updatedAt : new Date().toISOString(),
        }));
      setNotes((all) => [...incoming, ...all]);
      setStatus(`Restored ${incoming.length} note${incoming.length === 1 ? "" : "s"}.`);
    } catch {
      setStatus("That file is not a Notes backup.");
    }
  };

  const exportHtml = () => {
    const name = safeFileName(active.title, "note");
    const page = `<!doctype html><html><head><meta charset="utf-8"><title>${name}</title></head><body>${active.html}</body></html>`;
    downloadBlob(new Blob([page], { type: "text/html;charset=utf-8" }), `${name}.html`);
  };

  return (
    <div className="grid overflow-hidden rounded-xl border border-border bg-background md:grid-cols-[260px_1fr]">
      <aside className="flex max-h-[40vh] flex-col border-b border-border md:max-h-[75vh] md:border-r md:border-b-0">
        <div className="flex gap-1 p-2">
          <label className="relative flex-1">
            <span className="sr-only">Search notes</span>
            <Search className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="h-8 w-full rounded-md border border-border bg-background pr-2 pl-8 text-sm"
            />
          </label>
          <Button size="icon" aria-label="New note" onClick={create}><Plus /></Button>
        </div>
        <ul className="flex-1 overflow-y-auto px-2 pb-2" aria-label="Notes">
          {visible.map((n) => (
            <li key={n.id} className="group relative">
              <button
                type="button"
                onClick={() => select(n)}
                aria-current={n.id === active.id}
                className={cn("w-full rounded-md px-2 py-2 pr-14 text-left hover:bg-muted", n.id === active.id && "bg-muted")}
              >
                <span className="block truncate text-sm font-medium">{n.title || "Untitled"}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {new Date(n.updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </button>
              <span className="absolute top-2 right-1 flex">
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={n.pinned ? "Unpin note" : "Pin note"}
                  className={cn(!n.pinned && "opacity-50 group-hover:opacity-100 focus-visible:opacity-100")}
                  onClick={() => togglePin(n.id)}
                >
                  {n.pinned ? <PinOff /> : <Pin />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Delete note"
                  className="opacity-50 group-hover:opacity-100 focus-visible:opacity-100"
                  onClick={() => remove(n.id)}
                >
                  <Trash2 />
                </Button>
              </span>
            </li>
          ))}
          {!visible.length && <li className="p-3 text-sm text-muted-foreground">No notes match “{query}”.</li>}
        </ul>
        <div className="flex flex-wrap gap-1 border-t border-border p-2">
          <Button variant="ghost" size="xs" onClick={backup}><Download /> Backup</Button>
          <Button variant="ghost" size="xs" onClick={() => restoreInput.current?.click()}><Upload /> Restore</Button>
          <input
            ref={restoreInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void restore(f); e.target.value = ""; }}
          />
        </div>
      </aside>
      <section className="flex min-w-0 flex-col">
        <RichToolbar
          editor={editor}
          extra={<Button variant="ghost" size="xs" onClick={exportHtml}><FileCode2 /> .html</Button>}
        />
        <div className="min-h-[50vh] flex-1 overflow-auto px-5 py-5 md:max-h-[65vh]">
          <EditorContent editor={editor} />
        </div>
        <div className="border-t border-border px-3 py-1.5 text-xs text-muted-foreground" aria-live="polite">
          {status} · {notes.length} notes
        </div>
      </section>
    </div>
  );
}
