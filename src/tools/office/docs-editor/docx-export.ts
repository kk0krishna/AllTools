import type { JSONContent } from "@tiptap/react";
import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, ImageRun, LevelFormat,
  Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType,
  type FileChild, type ParagraphChild,
} from "docx";

/** Converts the editor's TipTap JSON into a .docx Blob, entirely in the browser. */

const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];

const ALIGN: Record<string, (typeof AlignmentType)[keyof typeof AlignmentType]> = {
  left: AlignmentType.LEFT, center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED,
};

type ListCtx = { kind: "bullet" | "ordered"; level: number; instance: number } | null;
type Extra = { quote?: boolean; code?: boolean };

function hex(color: unknown): string | undefined {
  if (typeof color !== "string") return undefined;
  return color.match(/^#?([0-9a-f]{6})$/i)?.[1];
}

function imageRun(n: JSONContent): ImageRun | null {
  const m = String(n.attrs?.src ?? "").match(/^data:image\/(png|jpe?g|gif|bmp);base64,(.+)$/i);
  // shortcut: only embedded png/jpg/gif/bmp images export, at a fixed 480x320; remote URLs are skipped.
  if (!m) return null;
  const kind = m[1].toLowerCase();
  const type = kind.startsWith("jp") ? "jpg" : (kind as "png" | "gif" | "bmp");
  const data = Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0));
  return new ImageRun({ type, data, transformation: { width: 480, height: 320 } });
}

function textRuns(nodes: JSONContent[] = [], code = false): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  for (const n of nodes) {
    if (n.type === "hardBreak") {
      out.push(new TextRun({ text: "", break: 1 }));
    } else if (n.type === "image") {
      const run = imageRun(n);
      if (run) out.push(run);
    } else if (n.type === "text" && n.text) {
      const marks = new Map((n.marks ?? []).map((m) => [m.type, m.attrs ?? {}]));
      const href = marks.get("link")?.href;
      const run = new TextRun({
        text: n.text,
        bold: marks.has("bold"),
        italics: marks.has("italic"),
        underline: marks.has("underline") || href ? {} : undefined,
        strike: marks.has("strike"),
        font: code || marks.has("code") ? "Consolas" : undefined,
        color: href ? "1155CC" : hex(marks.get("textStyle")?.color),
        highlight: marks.has("highlight") ? "yellow" : undefined,
      });
      out.push(typeof href === "string" ? new ExternalHyperlink({ link: href, children: [run] }) : run);
    }
  }
  return out;
}

function paragraph(n: JSONContent, list: ListCtx, extra: Extra): Paragraph {
  const level = n.type === "heading" ? Number(n.attrs?.level ?? 1) : 0;
  return new Paragraph({
    children: textRuns(n.content, extra.code),
    heading: level ? HEADINGS[level - 1] : undefined,
    alignment: ALIGN[String(n.attrs?.textAlign ?? "")],
    bullet: list?.kind === "bullet" ? { level: list.level } : undefined,
    numbering: list?.kind === "ordered" ? { reference: "ordered", level: list.level, instance: list.instance } : undefined,
    indent: extra.quote ? { left: 720 } : undefined,
    border: extra.quote ? { left: { style: BorderStyle.SINGLE, size: 12, color: "999999", space: 8 } } : undefined,
    shading: extra.code ? { fill: "F2F2F2" } : undefined,
  });
}

class Converter {
  private orderedInstance = 0;

  blocks(nodes: JSONContent[], list: ListCtx, extra: Extra = {}): FileChild[] {
    return nodes.flatMap((n) => this.block(n, list, extra));
  }

  private block(n: JSONContent, list: ListCtx, extra: Extra): FileChild[] {
    switch (n.type) {
      case "paragraph":
      case "heading":
        return [paragraph(n, list, extra)];
      case "codeBlock": {
        const text = n.content?.map((t) => t.text ?? "").join("") ?? "";
        return text.split("\n").map((line) =>
          paragraph({ type: "paragraph", content: line ? [{ type: "text", text: line }] : [] }, null, { code: true }));
      }
      case "blockquote":
        return this.blocks(n.content ?? [], list, { quote: true });
      case "bulletList":
      case "orderedList": {
        const kind = n.type === "bulletList" ? "bullet" : "ordered";
        const level = list ? list.level + 1 : 0;
        // Each top-level numbered list restarts at 1.
        const instance = kind === "ordered" && !list ? ++this.orderedInstance : list?.instance ?? 0;
        return (n.content ?? []).flatMap((item) => this.blocks(item.content ?? [], { kind, level, instance }, extra));
      }
      case "horizontalRule":
        return [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "BBBBBB", space: 1 } } })];
      case "table":
        return [this.table(n), new Paragraph({})];
      case "image":
        return [new Paragraph({ children: textRuns([n]) })];
      default:
        return n.content ? this.blocks(n.content, list, extra) : [];
    }
  }

  private table(n: JSONContent): Table {
    const rows = (n.content ?? []).map((row) => new TableRow({
      children: (row.content ?? []).map((cell) => {
        const paras = this.blocks(cell.content ?? [], null).filter((b): b is Paragraph => b instanceof Paragraph);
        return new TableCell({
          children: paras.length ? paras : [new Paragraph({})],
          columnSpan: Number(cell.attrs?.colspan ?? 1),
          rowSpan: Number(cell.attrs?.rowspan ?? 1),
          shading: cell.type === "tableHeader" ? { fill: "EDEDED" } : undefined,
        });
      }),
    }));
    return new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } });
  }
}

export async function docToDocx(doc: JSONContent, title: string): Promise<Blob> {
  const document = new Document({
    title,
    creator: "ToolVerse Docs",
    numbering: {
      config: [{
        reference: "ordered",
        levels: Array.from({ length: 6 }, (_, level) => ({
          level,
          format: [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN][level % 3],
          text: `%${level + 1}.`,
          alignment: AlignmentType.START,
          style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
        })),
      }],
    },
    sections: [{ children: new Converter().blocks(doc.content ?? [], null) }],
  });
  return Packer.toBlob(document);
}
