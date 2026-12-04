"use client";

import { useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import { TextStyle, Color } from "@tiptap/extension-text-style";
import { TableKit } from "@tiptap/extension-table";
import {
  Bold, Italic, Underline, Strikethrough, Code, Highlighter, Heading1, Heading2, Heading3,
  List, ListOrdered, Quote, SquareCode, Minus, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Undo2, Redo2, Table as TableIcon, ImagePlus, Link2, Pilcrow,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Shared TipTap setup for the Docs and Notes tools. */
export function useRichEditor(initialHtml: string, onUpdate: (html: string, text: string) => void, label: string) {
  return useEditor({
    immediatelyRender: false, // static export prerenders; build the editor on the client only
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight,
      TextStyle,
      Color,
      Image.configure({ allowBase64: true }),
      TableKit.configure({ table: { resizable: true } }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: { class: "office-doc focus:outline-none", "aria-label": label },
    },
    onUpdate: ({ editor }) => onUpdate(editor.getHTML(), editor.getText()),
  });
}

function ToolbarButton({ onClick, active, label, children }: {
  onClick: () => void; active?: boolean; label: string; children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-md text-foreground/80 hover:bg-muted [&_svg]:size-4",
        active && "bg-muted text-foreground ring-1 ring-border",
      )}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="mx-1 h-6 w-px bg-border" aria-hidden />;

function insertImageFromFile(editor: Editor) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => editor.chain().focus().setImage({ src: String(reader.result) }).run();
    reader.readAsDataURL(file);
  };
  input.click();
}

function setLink(editor: Editor) {
  const prev = editor.getAttributes("link").href as string | undefined;
  const url = window.prompt("Link URL (leave empty to remove)", prev ?? "https://");
  if (url === null) return;
  const trimmed = url.trim();
  if (trimmed === "") {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    return;
  }
  // Only web and mail links; blocks javascript: URLs.
  if (!/^(https?:|mailto:)/i.test(trimmed)) return;
  editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
}

export function RichToolbar({ editor, extra }: { editor: Editor | null; extra?: ReactNode }) {
  // Re-render on selection change so active states stay current.
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => e && ({
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"),
      strike: e.isActive("strike"), code: e.isActive("code"), highlight: e.isActive("highlight"),
      h1: e.isActive("heading", { level: 1 }), h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }), para: e.isActive("paragraph"),
      ul: e.isActive("bulletList"), ol: e.isActive("orderedList"), quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"), link: e.isActive("link"), table: e.isActive("table"),
      left: e.isActive({ textAlign: "left" }), center: e.isActive({ textAlign: "center" }),
      right: e.isActive({ textAlign: "right" }), justify: e.isActive({ textAlign: "justify" }),
      color: (e.getAttributes("textStyle").color as string | undefined) ?? "#000000",
    }),
  });
  if (!editor || !s) return <div className="h-11 border-b border-border" />;
  const c = () => editor.chain().focus();

  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-border bg-background p-1.5">
      <ToolbarButton label="Undo" onClick={() => c().undo().run()}><Undo2 /></ToolbarButton>
      <ToolbarButton label="Redo" onClick={() => c().redo().run()}><Redo2 /></ToolbarButton>
      <Sep />
      <ToolbarButton label="Paragraph" active={s.para} onClick={() => c().setParagraph().run()}><Pilcrow /></ToolbarButton>
      <ToolbarButton label="Heading 1" active={s.h1} onClick={() => c().toggleHeading({ level: 1 }).run()}><Heading1 /></ToolbarButton>
      <ToolbarButton label="Heading 2" active={s.h2} onClick={() => c().toggleHeading({ level: 2 }).run()}><Heading2 /></ToolbarButton>
      <ToolbarButton label="Heading 3" active={s.h3} onClick={() => c().toggleHeading({ level: 3 }).run()}><Heading3 /></ToolbarButton>
      <Sep />
      <ToolbarButton label="Bold" active={s.bold} onClick={() => c().toggleBold().run()}><Bold /></ToolbarButton>
      <ToolbarButton label="Italic" active={s.italic} onClick={() => c().toggleItalic().run()}><Italic /></ToolbarButton>
      <ToolbarButton label="Underline" active={s.underline} onClick={() => c().toggleUnderline().run()}><Underline /></ToolbarButton>
      <ToolbarButton label="Strikethrough" active={s.strike} onClick={() => c().toggleStrike().run()}><Strikethrough /></ToolbarButton>
      <ToolbarButton label="Inline code" active={s.code} onClick={() => c().toggleCode().run()}><Code /></ToolbarButton>
      <ToolbarButton label="Highlight" active={s.highlight} onClick={() => c().toggleHighlight().run()}><Highlighter /></ToolbarButton>
      <label title="Text colour" className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md hover:bg-muted">
        <span className="sr-only">Text colour</span>
        <input
          type="color"
          value={s.color}
          onChange={(ev) => c().setColor(ev.target.value).run()}
          className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
        />
      </label>
      <ToolbarButton label="Link" active={s.link} onClick={() => setLink(editor)}><Link2 /></ToolbarButton>
      <Sep />
      <ToolbarButton label="Align left" active={s.left} onClick={() => c().setTextAlign("left").run()}><AlignLeft /></ToolbarButton>
      <ToolbarButton label="Align centre" active={s.center} onClick={() => c().setTextAlign("center").run()}><AlignCenter /></ToolbarButton>
      <ToolbarButton label="Align right" active={s.right} onClick={() => c().setTextAlign("right").run()}><AlignRight /></ToolbarButton>
      <ToolbarButton label="Justify" active={s.justify} onClick={() => c().setTextAlign("justify").run()}><AlignJustify /></ToolbarButton>
      <Sep />
      <ToolbarButton label="Bulleted list" active={s.ul} onClick={() => c().toggleBulletList().run()}><List /></ToolbarButton>
      <ToolbarButton label="Numbered list" active={s.ol} onClick={() => c().toggleOrderedList().run()}><ListOrdered /></ToolbarButton>
      <ToolbarButton label="Quote" active={s.quote} onClick={() => c().toggleBlockquote().run()}><Quote /></ToolbarButton>
      <ToolbarButton label="Code block" active={s.codeBlock} onClick={() => c().toggleCodeBlock().run()}><SquareCode /></ToolbarButton>
      <ToolbarButton label="Divider" onClick={() => c().setHorizontalRule().run()}><Minus /></ToolbarButton>
      <ToolbarButton label="Insert table" onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><TableIcon /></ToolbarButton>
      <ToolbarButton label="Insert image" onClick={() => insertImageFromFile(editor)}><ImagePlus /></ToolbarButton>
      {s.table && (
        <span className="ml-1 flex flex-wrap gap-1 text-xs">
          {([
            ["+ Row", () => c().addRowAfter().run()],
            ["+ Col", () => c().addColumnAfter().run()],
            ["− Row", () => c().deleteRow().run()],
            ["− Col", () => c().deleteColumn().run()],
            ["Delete table", () => c().deleteTable().run()],
          ] as const).map(([label, fn]) => (
            <button key={label} type="button" onClick={fn} className="rounded border border-border px-1.5 py-1 hover:bg-muted">
              {label}
            </button>
          ))}
        </span>
      )}
      {extra && <span className="ml-auto flex flex-wrap items-center gap-1">{extra}</span>}
    </div>
  );
}
