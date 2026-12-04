"use client";

import { useRef, useState } from "react";
import { EditorContent, useEditorState } from "@tiptap/react";
import { FilePlus2, FolderOpen, FileDown, FileCode2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RichToolbar, useRichEditor } from "../shared/RichTextEditor";
import { downloadBlob, loadJson, printHtml, safeFileName, saveJson } from "../shared/storage";

const STORAGE_KEY = "toolverse.office.docs";
const SAVE_DELAY_MS = 600;

interface StoredDoc { title: string; html: string }

const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

const STARTER: StoredDoc = {
  title: "Untitled document",
  html: "<h1>Untitled document</h1><p>Start typing. Everything is saved in this browser as you go, and you can export to Word (.docx), HTML or PDF.</p>",
};

export function DocsEditor() {
  const [initial] = useState(() => loadJson<StoredDoc>(STORAGE_KEY, STARTER));
  const [title, setTitle] = useState(initial.title);
  const [status, setStatus] = useState("Saved on this device");
  const [busy, setBusy] = useState(false);
  const titleRef = useRef(title);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const persist = (html: string) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setStatus("Saving…");
    saveTimer.current = setTimeout(() => {
      const ok = saveJson(STORAGE_KEY, { title: titleRef.current, html });
      setStatus(ok ? "Saved on this device" : "Not saved: browser storage is full. Export a copy.");
    }, SAVE_DELAY_MS);
  };

  const editor = useRichEditor(initial.html, persist, "Document body");
  const words = useEditorState({ editor, selector: ({ editor: e }) => (e ? countWords(e.getText()) : 0) }) ?? 0;

  const changeTitle = (next: string) => {
    titleRef.current = next;
    setTitle(next);
    if (editor) persist(editor.getHTML());
  };

  const fileBase = safeFileName(title, "document");

  const newDoc = () => {
    if (!editor || !window.confirm("Start a new document? The current one will be replaced (export it first to keep a copy).")) return;
    changeTitle("Untitled document");
    editor.commands.setContent("<p></p>", { emitUpdate: true });
  };

  const openFile = async (file: File) => {
    if (!editor) return;
    setBusy(true);
    try {
      let html: string;
      if (/\.docx$/i.test(file.name)) {
        const mammoth = await import("mammoth");
        html = (await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value;
      } else if (/\.html?$/i.test(file.name)) {
        html = await file.text();
      } else {
        const text = await file.text();
        const esc = (s: string) => s.replace(/[<&>]/g, (ch) => ({ "<": "&lt;", "&": "&amp;", ">": "&gt;" })[ch] ?? ch);
        html = text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
      }
      // TipTap parses through its schema, so scripts and unknown tags are dropped.
      changeTitle(file.name.replace(/\.[^.]+$/, ""));
      editor.commands.setContent(html, { emitUpdate: true });
    } catch {
      setStatus("Could not read that file. Try a .docx, .html or .txt file.");
    } finally {
      setBusy(false);
    }
  };

  const exportDocx = async () => {
    if (!editor) return;
    setBusy(true);
    try {
      const { docToDocx } = await import("./docx-export");
      downloadBlob(await docToDocx(editor.getJSON(), title), `${fileBase}.docx`);
    } catch {
      setStatus("Word export failed. Try HTML or PDF instead.");
    } finally {
      setBusy(false);
    }
  };

  const exportHtml = () => {
    if (!editor) return;
    const page = `<!doctype html><html><head><meta charset="utf-8"><title>${fileBase}</title></head><body>${editor.getHTML()}</body></html>`;
    downloadBlob(new Blob([page], { type: "text/html;charset=utf-8" }), `${fileBase}.html`);
  };

  const exportPdf = () => {
    if (editor && !printHtml(title, editor.getHTML())) setStatus("Allow pop-ups to print or save as PDF.");
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-background px-3 py-2">
        <input
          value={title}
          onChange={(e) => changeTitle(e.target.value)}
          aria-label="Document title"
          className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none"
        />
        <Button variant="ghost" size="sm" onClick={newDoc}><FilePlus2 /> New</Button>
        <Button variant="ghost" size="sm" onClick={() => fileInput.current?.click()} disabled={busy}><FolderOpen /> Open</Button>
        <input
          ref={fileInput}
          type="file"
          accept=".docx,.html,.htm,.txt,.md"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void openFile(f); e.target.value = ""; }}
        />
        <Button variant="outline" size="sm" onClick={exportDocx} disabled={busy}><FileDown /> .docx</Button>
        <Button variant="outline" size="sm" onClick={exportHtml}><FileCode2 /> .html</Button>
        <Button variant="outline" size="sm" onClick={exportPdf}><Printer /> PDF</Button>
      </div>
      <div className="sticky top-0 z-10">
        <RichToolbar editor={editor} />
      </div>
      <div className="max-h-[75vh] overflow-auto px-2 py-6 sm:px-6">
        <div className="mx-auto min-h-[60vh] max-w-[816px] rounded-sm bg-background px-6 py-8 shadow-sm ring-1 ring-border sm:px-16 sm:py-14">
          <EditorContent editor={editor} />
        </div>
      </div>
      <div className="flex justify-between border-t border-border bg-background px-3 py-1.5 text-xs text-muted-foreground" aria-live="polite">
        <span>{status}</span>
        <span>{words.toLocaleString()} words</span>
      </div>
    </div>
  );
}
