import { baseName, type OutputFile } from "../engine";
import { extractContent, requireText, type PageContent, type PageImage } from "./extract";
import { bodySize, cellValue, groupTables, toBlocks, toGrid, type Block, type Run } from "./layout";
import { buildOdp, buildOdt, esc, typedZip } from "./odf";
import { rtfEscape } from "./rtf";

type Progress = (s: string) => void;

export interface PagePart {
  y: number;
  block?: Block;
  image?: PageImage;
  table?: string[][];
}

const toBase64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const dataUri = (img: PageImage) => `data:image/png;base64,${toBase64(img.png)}`;
 
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

async function readPages(file: File, progress: Progress, images = true): Promise<PageContent[]> {
  const pages = await extractContent(file, { images, onPage: (d, t) => progress(`Reading page ${d} of ${t}`) });
  requireText(pages);
  return pages;
}

/** Paragraphs in reading order with each picture slotted in where it sits on the page. */
function flow(page: PageContent, body: number): PagePart[] {
  let y = 0;
  const parts: PagePart[] = groupTables(toBlocks(page.pieces, body)).map((item) => {
    if (Array.isArray(item)) return { y, table: item };
    y = item.y;
    return { y, block: item };
  });
  for (const image of page.images) {
    if (image.width > page.width * 0.95 && image.height > page.height * 0.95) continue; // page background
    const at = parts.findIndex((p) => p.y > image.y);
    parts.splice(at < 0 ? parts.length : at, 0, { y: image.y, image });
  }
  return parts;
}

async function readFlow(file: File, progress: Progress) {
  const pages = await readPages(file, progress);
  const body = bodySize(pages.map((p) => p.pieces));
  return pages.map((page) => ({ page, parts: flow(page, body) }));
}

async function toDocx(file: File, progress: Progress): Promise<Blob> {
  const d = await import("docx");
  const pages = await readFlow(file, progress);
  const headings = [undefined, d.HeadingLevel.HEADING_1, d.HeadingLevel.HEADING_2, d.HeadingLevel.HEADING_3];
  const twips = (pt: number) => Math.round(pt * 20);
  const MARGIN = 50;

  const picture = (image: PageImage, pageWidth: number) => {
    const s = Math.min(1, (pageWidth - MARGIN * 2) / image.width) * (96 / 72);
    const px = (v: number) => Math.max(1, Math.round(v * s));
    return new d.Paragraph({
      children: [new d.ImageRun({ type: "png", data: image.png, transformation: { width: px(image.width), height: px(image.height) } })],
    });
  };
  const paragraph = (b: Block) =>
    new d.Paragraph({
      heading: headings[b.level],
      bullet: b.bullet ? { level: 0 } : undefined,
      spacing: { after: 120 },
      children: b.runs.map((r) => new d.TextRun({
        children: clean(r.text).split("\t").flatMap((t, i) => (i > 0 ? [new d.Tab(), t] : [t])),
        bold: r.bold, italics: r.italic, size: Math.round(b.size * 2), font: "Calibri", color: "000000",
      })),
    });

  const table = (rows: string[][]) =>
    new d.Table({
      width: { size: 100, type: d.WidthType.PERCENTAGE },
      rows: rows.map((r) => new d.TableRow({ children: r.map((c) => new d.TableCell({ children: [new d.Paragraph(clean(c))] })) })),
    });

  const doc = new d.Document({
    sections: pages.map(({ page, parts }) => ({
      properties: {
        page: {
          // docx swaps the sides itself for landscape, so pass the short side first
          size: {
            width: twips(Math.min(page.width, page.height)), height: twips(Math.max(page.width, page.height)),
            orientation: page.width > page.height ? d.PageOrientation.LANDSCAPE : d.PageOrientation.PORTRAIT,
          },
          margin: { top: twips(MARGIN), bottom: twips(MARGIN), left: twips(MARGIN), right: twips(MARGIN) },
        },
      },
      children: parts.map((p) => (p.image ? picture(p.image, page.width) : p.table ? table(p.table) : paragraph(p.block!))),
    })),
  });
  return d.Packer.toBlob(doc);
}

const runHtml = (r: Run) => {
  const t = esc(r.text).replace(/\t/g, " &#160; ");
  const b = r.bold ? `<strong>${t}</strong>` : t;
  return r.italic ? `<em>${b}</em>` : b;
};

function partsHtml(parts: PagePart[], src: (img: PageImage) => string): string {
  let html = "";
  let list = false;
  for (const { block, image, table } of parts) {
    const bullet = Boolean(block?.bullet);
    if (bullet !== list) html += bullet ? "<ul>\n" : "</ul>\n";
    list = bullet;
    if (table) html += `<table>${table.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("\n")}</table>\n`;
    else if (image) html += `<p><img src="${src(image)}" alt="" width="${Math.round(image.width)}" /></p>\n`;
    else if (block) {
      const tag = bullet ? "li" : block.level ? `h${block.level}` : "p";
      html += `<${tag}>${block.runs.map(runHtml).join("")}</${tag}>\n`;
    }
  }
  return html + (list ? "</ul>\n" : "");
}

const PAGE_CSS =
  "body{max-width:46rem;margin:2rem auto;padding:0 1rem;font:1rem/1.6 system-ui,sans-serif}img{max-width:100%;height:auto}table{border-collapse:collapse;margin:1rem 0}td{border:1px solid #bbb;padding:.3rem .6rem}section+section{margin-top:2rem;border-top:1px solid #ccc;padding-top:2rem}";

async function toHtml(file: File, progress: Progress): Promise<Blob> {
  const pages = await readFlow(file, progress);
  const body = pages.map(({ parts }) => `<section>\n${partsHtml(parts, dataUri)}</section>`).join("\n");
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(baseName(file.name))}</title><style>${PAGE_CSS}</style>`;
  return new Blob([`<!doctype html>\n<html><head>${head}</head><body>\n${body}\n</body></html>`], { type: "text/html;charset=utf-8" });
}

async function toMarkdown(file: File, progress: Progress): Promise<Blob> {
  const pages = await readFlow(file, progress);
  const run = (r: Run) => {
    const t = r.text.replace(/([\\`*_[\]<>#])/g, "\\$1").replace(/\t/g, " ");
    const mark = r.bold && r.italic ? "***" : r.bold ? "**" : r.italic ? "*" : "";
    return t.trim() ? t.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${mark}$2${mark}$3`) : t;
  };
  const prefix = (b: Block) => (b.level ? `${"#".repeat(b.level)} ` : b.bullet ? "- " : "");
  const tableMd = ([head, ...rows]: string[][]) =>
    [head, head.map(() => "---"), ...rows].map((r) => `| ${r.map((c) => c.replace(/\|/g, "\\|")).join(" | ")} |`).join("\n");
  const md = pages.flatMap(({ parts }) => parts.flatMap(({ block, table }) => (table ? [tableMd(table)] : block ? [prefix(block) + block.runs.map(run).join("").trim()] : [])));
  return new Blob([`${md.join("\n\n")}\n`], { type: "text/markdown;charset=utf-8" });
}

async function toEpub(file: File, progress: Progress): Promise<Blob> {
  const pages = await readFlow(file, progress);
  const title = esc(baseName(file.name));
  const images: PageImage[] = [];
  const xml = '<?xml version="1.0" encoding="UTF-8"?>';
  const chapters = pages.map(({ parts }, i) => {
    const body = partsHtml(parts, (img) => `img${images.push(img)}.png`);
    return `${xml}\n<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title} ${i + 1}</title></head><body>${body || "<p></p>"}</body></html>`;
  });
  const items = [
    ...chapters.map((_, i) => `<item id="p${i}" href="p${i}.xhtml" media-type="application/xhtml+xml"/>`),
    ...images.map((_, i) => `<item id="m${i}" href="img${i + 1}.png" media-type="image/png"/>`),
  ].join("");
  const meta = `<dc:identifier id="id">urn:uuid:${crypto.randomUUID()}</dc:identifier><dc:title>${title}</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta>`;
  const opf = `${xml}<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/">${meta}</metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${items}</manifest><spine>${chapters.map((_, i) => `<itemref idref="p${i}"/>`).join("")}</spine></package>`;
  const nav = `${xml}<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${title}</title></head><body><nav epub:type="toc"><ol>${chapters.map((_, i) => `<li><a href="p${i}.xhtml">Page ${i + 1}</a></li>`).join("")}</ol></nav></body></html>`;
  return typedZip("application/epub+zip", (z) => {
    z.file("META-INF/container.xml", `${xml}<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
    z.file("OEBPS/content.opf", opf);
    z.file("OEBPS/nav.xhtml", nav);
    chapters.forEach((c, i) => z.file(`OEBPS/p${i}.xhtml`, c));
    images.forEach((m, i) => z.file(`OEBPS/img${i + 1}.png`, m.png));
  });
}

async function toRtf(file: File, progress: Progress): Promise<Blob> {
  const pages = await readFlow(file, progress);
  const hex = (b: Uint8Array) => Array.from(b, (v) => v.toString(16).padStart(2, "0")).join("");
  const twips = (pt: number) => Math.round(pt * 20);
  const part = ({ block: b, image, table }: PagePart) => {
    if (table) return table.map((r) => `\\pard ${r.map(rtfEscape).join("\\tab ")}\\par\n`).join("");
    if (image) return `{\\pict\\pngblip\\picw${image.pxWidth}\\pich${image.pxHeight}\\picwgoal${twips(image.width)}\\pichgoal${twips(image.height)} ${hex(image.png)}}\\par\n`;
    if (!b) return "";
    const runs = b.runs.map((r) => `{${r.bold ? "\\b" : ""}${r.italic ? "\\i" : ""} ${rtfEscape(r.text)}}`).join("");
    return `\\pard\\sa120 ${b.bullet ? "\\bullet\\tab " : ""}{\\fs${Math.round(b.size * 2)} ${runs}}\\par\n`;
  };
  const body = pages.map(({ parts }) => parts.map(part).join("")).join("\\page\n");
  return new Blob([`{\\rtf1\\ansi\\ansicpg1252\\deff0\\uc1{\\fonttbl{\\f0 Calibri;}}\\f0\n${body}}`], { type: "application/rtf" });
}

async function toSheet(file: File, format: "xlsx" | "ods", progress: Progress): Promise<Blob> {
  const XLSX = await import("@e965/xlsx");
  const pages = await readPages(file, progress, false);
  const book = XLSX.utils.book_new();
  pages.forEach((p, i) => {
    const grid = toGrid(p.pieces);
    const tableRows = grid.filter((r) => r.filter(Boolean).length > 1);
    const sheet = XLSX.utils.aoa_to_sheet(grid.map((r) => r.map(cellValue)));
    sheet["!cols"] = (grid[0] ?? []).map((_, c) => ({ wch: Math.min(50, Math.max(8, ...tableRows.map((r) => r[c].length))) }));
    XLSX.utils.book_append_sheet(book, sheet, `Page ${i + 1}`);
  });
  return new Blob([XLSX.write(book, { bookType: format, type: "array" })]);
}

async function toPptx(file: File, progress: Progress): Promise<Blob> {
  const { default: Pptx } = await import("pptxgenjs");
  const pages = await readPages(file, progress);
  const body = bodySize(pages.map((p) => p.pieces));
  const deck = new Pptx();
  const first = pages[0];
  deck.defineLayout({ name: "PDF", width: first.width / 72, height: first.height / 72 });
  deck.layout = "PDF";
  for (const page of pages) {
    const slide = deck.addSlide();
    const s = Math.min(first.width / page.width, first.height / page.height) / 72;
    for (const img of page.images) slide.addImage({ data: dataUri(img), x: img.x * s, y: img.y * s, w: img.width * s, h: img.height * s });
    for (const b of toBlocks(page.pieces, body)) {
      const fontSize = Math.max(1, Math.round(b.size * s * 72));
      slide.addText(
        b.runs.map((r) => ({ text: clean(r.text), options: { bold: r.bold, italic: r.italic, fontSize, color: "000000" } })),
        { x: b.x * s, y: b.y * s, w: (b.width + b.size) * s * 1.04, h: b.lines * b.size * 1.3 * s, margin: 0, valign: "top", wrap: b.lines > 1, bullet: b.bullet }
      );
    }
  }
  return (await deck.write({ outputType: "blob" })) as Blob;
}

const WRITERS = {
  docx: toDocx,
  pptx: toPptx,
  xlsx: (f: File, p: Progress) => toSheet(f, "xlsx", p),
  ods: (f: File, p: Progress) => toSheet(f, "ods", p),
  odt: async (f: File, p: Progress) => buildOdt(await readFlow(f, p)),
  odp: async (f: File, p: Progress) => buildOdp(await readPages(f, p)),
  rtf: toRtf,
  epub: toEpub,
  html: toHtml,
  md: toMarkdown,
};
export type DocFormat = keyof typeof WRITERS;

export async function convertPdf(file: File, format: DocFormat, progress: Progress): Promise<OutputFile> {
  return { name: `${baseName(file.name)}.${format}`, blob: await WRITERS[format](file, progress) };
}
