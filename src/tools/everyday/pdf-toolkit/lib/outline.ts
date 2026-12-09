import type { PDFDocumentProxy } from "pdfjs-dist";
import { withPdfjs } from "./extract";

type Node = Awaited<ReturnType<PDFDocumentProxy["getOutline"]>>[number];

/** Existing bookmarks in the "page title" line format the bookmark tool uses. */
export function readOutline(file: File): Promise<string> {
  return withPdfjs(file, async (doc) => {
    const lines: string[] = [];
    const walk = async (nodes: Node[], depth: number) => {
      for (const n of nodes) {
        const dest = typeof n.dest === "string" ? await doc.getDestination(n.dest) : n.dest;
        const target: unknown = dest?.[0];
        const page = typeof target === "number" ? target : target ? await doc.getPageIndex(target as Parameters<PDFDocumentProxy["getPageIndex"]>[0]).catch(() => -1) : -1;
        if (page >= 0) lines.push(`${"  ".repeat(depth)}${page + 1} ${n.title}`);
        await walk(n.items, depth + 1);
      }
    };
    await walk((await doc.getOutline()) ?? [], 0);
    return lines.join("\n");
  });
}
