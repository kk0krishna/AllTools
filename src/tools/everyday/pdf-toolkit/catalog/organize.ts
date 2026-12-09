import {
  BookOpen, Bookmark, Combine, Crop, FileImage, FileMinus, FilePlus2, FileType, Files, Grid2x2, LayoutGrid, ListOrdered, Printer, RotateCw, Scissors, Split,
  SquareSplitHorizontal,
} from "lucide-react";
import dynamic from "next/dynamic";
import {
  baseName, cropMargins, deletePages, extractPages, getPageCount, insertBlankPages, mergePdfs, nUp, pdfToText, rotatePages, splitByRanges, splitEveryPage, type PerSheet,
} from "../engine";
import { parsePageRange, partsBySize, partsFromCuts } from "../page-range";
import type { OutlineEntry } from "../lib/booklet";
import { PDF, type Field, type Opts, type ToolDef } from "../types";

const OrganizePages = dynamic(() => import("../components/OrganizePages").then((m) => m.OrganizePages), { ssr: false });
const PrintView = dynamic(() => import("./views").then((m) => m.PdfPrint), { ssr: false });

export const pagesField = (label = "Pages (leave empty for all)", required = false): Field => ({
  key: "range", label, type: "pages", pick: "some", wide: true, required, placeholder: "e.g. 1-3, 5, 8-", hint: 'Use commas and ranges. "5-" means page 5 to the end.',
});

/** Page list typed by the user → zero-based indices; undefined = all pages. */
export async function pagesOf(file: File, o: Opts): Promise<number[] | undefined> {
  const spec = o.str("range");
  return spec.trim() ? parsePageRange(spec, await getPageCount(file)) : undefined;
}

const PAPERS: [string, string][] = [["a4", "A4"], ["a3", "A3"], ["letter", "US Letter"]];

export const organizeTools: ToolDef[] = [
  {
    id: "merge", title: "Merge PDF", desc: "Combine several PDFs into one, in any order.", icon: Combine, group: "Organize", keywords: "join combine", accept: PDF, multi: true, minFiles: 2,
    detail: { id: "assemble", label: "Arrange single pages" },
    fields: [
      { key: "marks", label: "Add a bookmark for each file", type: "checkbox", value: false },
      { key: "even", label: "Add a blank page after files with an odd page count (for double-sided printing)", type: "checkbox", value: false },
    ],
    run: async (files, o) => {
      const merged = await mergePdfs(files, o.bool("even"));
      if (!o.bool("marks")) return { files: [merged] };
      const list: OutlineEntry[] = [];
      let page = 1;
      for (const file of files) {
        list.push({ page, title: baseName(file.name), level: 0 });
        const count = await getPageCount(file);
        page += count + (o.bool("even") ? count % 2 : 0);
      }
      const marked = await (await import("../lib/page-ops")).setBookmarks(new File([merged.blob], merged.name, { type: merged.blob.type }), list);
      return { files: [{ ...marked, name: merged.name }] };
    },
  },
  { id: "assemble", title: "Assemble PDF", desc: "Mix pages from several PDFs: drag, rotate, duplicate, delete.", icon: Files, group: "Organize", keywords: "build combine pages", view: OrganizePages },
  {
    id: "split", title: "Split PDF", desc: "Cut a PDF into single pages or into parts you choose.", icon: Scissors, group: "Organize", keywords: "separate cut", accept: PDF,
    fields: [
      { key: "how", label: "Split into", type: "select", value: "each", options: [["each", "Single pages"], ["every", "Every few pages"], ["cut", "Cut where I click"], ["odd", "Odd and even pages"], ["size", "By file size"], ["parts", "Type the parts"]] },
      { key: "cuts", label: "Click the last page of each part", type: "pages", pick: "cut", wide: true, required: true, show: (o) => o.str("how") === "cut" },
      { key: "mb", label: "Largest size of a part (MB)", type: "number", value: 5, min: 0.1, step: 0.1, required: true, show: (o) => o.str("how") === "size" },
      { key: "every", label: "Pages per part", type: "number", value: 2, min: 1, show: (o) => o.str("how") === "every" },
      { key: "groups", label: "Parts, one per line", type: "textarea", wide: true, required: true, placeholder: "1-3\n4-6\n7-", hint: "Each line becomes its own PDF.", show: (o) => o.str("how") === "parts" },
    ],
    run: async ([file], o) => {
      if (o.str("how") === "each") return { files: await splitEveryPage(file) };
      if (o.str("how") === "parts") return { files: await splitByRanges(file, o.str("groups"), parsePageRange) };
      const total = await getPageCount(file);
      if (o.str("how") === "cut") return { files: await splitByRanges(file, partsFromCuts(parsePageRange(o.str("cuts"), total), total).join(";"), parsePageRange) };
      if (o.str("how") === "odd") {
        if (total < 2) throw new Error("This PDF has only one page.");
        const half = async (rest: number, name: string) => ({ ...(await extractPages(file, Array.from({ length: total }, (_, i) => i).filter((i) => i % 2 === rest))), name: `${baseName(file.name)}_${name}.pdf` });
        return { files: [await half(0, "odd"), await half(1, "even")] };
      }
      if (o.str("how") === "size") {
        // shortcut: adds up single-page sizes, so shared fonts count twice and parts may end up smaller than needed
        const limit = o.num("mb") * 1024 * 1024;
        const sizes = (await splitEveryPage(file)).map((p) => p.blob.size);
        const big = sizes.filter((s) => s > limit).length;
        return { files: await splitByRanges(file, partsBySize(sizes, limit).join(";"), parsePageRange), notes: big ? [`${big} page(s) are bigger than the limit on their own.`] : [] };
      }
      const size = Math.max(1, Math.round(o.num("every")));
      const parts = Array.from({ length: Math.ceil(total / size) }, (_, i) => `${i * size + 1}-${Math.min(total, (i + 1) * size)}`);
      return { files: await splitByRanges(file, parts.join(";"), parsePageRange) };
    },
  },
  { id: "rearrange", title: "Rearrange PDF pages", desc: "Drag pages into a new order.", icon: ListOrdered, group: "Organize", keywords: "reorder sort move", view: OrganizePages },
  {
    id: "delete", title: "Remove PDF pages", desc: "Delete blank or unwanted pages.", icon: FileMinus, group: "Organize", keywords: "delete", accept: PDF,
    fields: [{ ...pagesField("Click the pages to remove", true), pick: "remove" }],
    run: async ([file], o) => ({ files: [await deletePages(file, (await pagesOf(file, o))!)] }),
  },
  {
    id: "extract", title: "Extract PDF pages", desc: "Save only the pages you need, in any order.", icon: Split, group: "Organize", keywords: "pick select", accept: PDF,
    fields: [{ ...pagesField("Click the pages to keep, in the order you want", true), pick: "order", placeholder: "e.g. 1-3, 5 or 3,1,2" }],
    run: async ([file], o) => ({ files: [await extractPages(file, (await pagesOf(file, o))!)] }),
  },
  {
    id: "rotate", title: "Rotate PDF pages", desc: "Fix sideways or upside-down pages.", icon: RotateCw, group: "Organize", keywords: "turn", accept: PDF,
    fields: [
      { key: "angle", label: "Rotate by", type: "select", value: "90", options: [["90", "90° clockwise"], ["180", "180°"], ["270", "90° counter-clockwise"]] },
      { ...pagesField(), turn: (o) => o.num("angle") },
    ],
    run: async ([file], o) => ({ files: [await rotatePages(file, o.num("angle") as 90 | 180 | 270, await pagesOf(file, o))] }),
  },
  {
    id: "blank", title: "Insert blank pages", desc: "Add empty pages for notes or duplex printing.", icon: FilePlus2, group: "Organize", keywords: "add empty", accept: PDF,
    fields: [{ key: "after", label: "Insert a blank page after page(s)", type: "text", wide: true, required: true, placeholder: "e.g. 2, 5 (0 = at the start)" }],
    run: async ([file], o) => {
      const after = o.str("after").split(/[,\s]+/).filter(Boolean).map(Number);
      if (after.some((n) => !Number.isInteger(n))) throw new Error("Enter page numbers to insert after, e.g. 2, 5 (0 = before page 1).");
      return { files: [await insertBlankPages(file, after)] };
    },
  },
  {
    id: "nup", title: "Pages per sheet", desc: "Put 2 to 16 pages on one sheet.", icon: LayoutGrid, group: "Organize", keywords: "n-up handout", accept: PDF,
    fields: [{ key: "per", label: "Pages per sheet", type: "select", value: "2", options: ["2", "4", "6", "8", "9", "16"].map((n): [string, string] => [n, n]) }],
    run: async ([file], o) => ({ files: [await nUp(file, o.num("per") as PerSheet)] }),
  },
  { id: "print", title: "Print PDF", desc: "Open a PDF and send it to your printer.", icon: Printer, group: "Organize", view: PrintView },
  {
    id: "booklet", title: "Create booklet", desc: "Arrange pages so the printed sheets fold into a booklet.", icon: BookOpen, group: "Organize", keywords: "brochure fold", accept: PDF,
    fields: [{ key: "paper", label: "Paper in the printer", type: "select", value: "a4", options: PAPERS, hint: "Print on both sides and flip on the short edge, then fold in the middle." }],
    run: async ([file], o) => ({ files: [await (await import("../lib/page-ops")).makeBooklet(file, o.str("paper") as "a4" | "a3" | "letter")] }),
  },
  {
    id: "poster", title: "Print PDF as poster", desc: "Enlarge a page over several sheets to glue together.", icon: Grid2x2, group: "Organize", keywords: "tile enlarge big", accept: PDF,
    fields: [
      { key: "paper", label: "Sheet size", type: "select", value: "a4", options: PAPERS },
      { key: "cols", label: "Sheets across", type: "number", value: 2, min: 1, max: 10 },
      { key: "rows", label: "Sheets down", type: "number", value: 2, min: 1, max: 10 },
      { key: "overlap", label: "Overlap for gluing (mm)", type: "number", value: 10, min: 0, max: 40 },
    ],
    run: async ([file], o) => ({ files: [await (await import("../lib/page-ops")).makePoster(file, o.str("paper"), o.num("cols"), o.num("rows"), o.num("overlap"))] }),
  },
  {
    id: "halve", title: "Halve PDF pages", desc: "Split double-page scans into single pages.", icon: SquareSplitHorizontal, group: "Organize", keywords: "cut half book scan", accept: PDF,
    fields: [
      { key: "cut", label: "Cut", type: "select", value: "v", options: [["v", "Left and right half"], ["h", "Top and bottom half"]] },
      pagesField("Pages to halve (leave empty for all)"),
    ],
    run: async ([file], o) => ({ files: [await (await import("../lib/page-ops")).halvePages(file, o.str("cut") === "v", await pagesOf(file, o))] }),
  },
  {
    id: "bookmarks", title: "Bookmark PDF", desc: "Add or change the clickable table of contents.", icon: Bookmark, group: "Organize", keywords: "outline contents chapters", accept: PDF,
    fields: [{
      key: "list", label: "Bookmarks: page number, then title", type: "textarea", wide: true, required: true, placeholder: "1 Introduction\n3 Chapter one\n  4 First section\n9 Summary",
      hint: "Two spaces at the start of a line make a sub-bookmark. This replaces the existing bookmarks.",
    }],
    prefill: async (file) => ({ list: await (await import("../lib/outline")).readOutline(file) }),
    run: async ([file], o) => {
      const { parseOutline } = await import("../lib/booklet");
      return { files: [await (await import("../lib/page-ops")).setBookmarks(file, parseOutline(o.str("list"), await getPageCount(file)))] };
    },
  },
  {
    id: "extract-images", title: "Extract PDF images", desc: "Save the pictures inside a PDF as PNG files.", icon: FileImage, group: "Organize", keywords: "photos pictures", accept: PDF,
    fields: [{ key: "min", label: "Skip pictures smaller than (pixels)", type: "number", value: 50, min: 1 }],
    run: async ([file], o, progress) => ({ files: await (await import("../lib/inspect")).extractImages(file, o.num("min"), progress) }),
  },
  {
    id: "copy", title: "Copy from PDF", desc: "Show all text so you can copy it.", icon: FileType, group: "Organize", keywords: "text clipboard", accept: PDF,
    run: async ([file]) => ({ report: await (await pdfToText(file)).blob.text() }),
  },
  {
    id: "crop", title: "Crop PDF", desc: "Trim margins from pages.", icon: Crop, group: "Edit", keywords: "cut margins borders", accept: PDF,
    fields: [{ key: "mm", label: "Trim from each side (mm)", type: "range", value: 10, min: 2, max: 60, step: 1 }, pagesField()],
    run: async ([file], o) => ({ files: [await cropMargins(file, o.num("mm"), await pagesOf(file, o))] }),
  },
];
