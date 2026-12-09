import { baseName, imagesToPdf } from "../engine";
import type { ToolResult } from "../types";
import { esc } from "./odf";
import { htmlToPdf, type HtmlPdfOptions } from "./html-to-pdf";
import { rtfToHtml } from "./rtf";

type Progress = (s: string) => void;
interface HtmlDoc {
  html: string;
  options?: HtmlPdfOptions;
}

const extension = (file: File) => file.name.split(".").pop()?.toLowerCase() ?? "";
const textHtml = (text: string) => text.split(/\r?\n/).map((l) => `<p style="margin:0">${esc(l).replace(/^ +/, (s) => " ".repeat(s.length)).replace(/\t/g, "    ") || "&nbsp;"}</p>`).join("");

/** Text files are not always UTF-8; fall back to the Windows encoding instead of showing "�". */
async function readText(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

async function openZip(file: File) {
  const { default: JSZip } = await import("jszip");
  return JSZip.loadAsync(await file.arrayBuffer()).catch(() => {
    throw new Error("This file is damaged or password-protected.");
  });
}

async function docx(file: File): Promise<HtmlDoc> {
  const { default: mammoth } = await import("mammoth");
  return { html: (await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value };
}

async function sheet(file: File): Promise<HtmlDoc> {
  const XLSX = await import("@e965/xlsx");
  const source = extension(file) === "csv" ? await readText(file) : new Uint8Array(await file.arrayBuffer());
  const book = XLSX.read(source, { type: typeof source === "string" ? "string" : "array", cellDates: true });
  let widest = 1;
  const parts = book.SheetNames.flatMap((name, i) => {
    if (book.Workbook?.Sheets?.[i]?.Hidden) return [];
    const rows = XLSX.utils.sheet_to_json<string[]>(book.Sheets[name], { header: 1, raw: false, defval: "", blankrows: false });
    if (rows.length === 0) return [];
    const columns = Math.max(...rows.map((r) => r.length));
    widest = Math.max(widest, columns);
    const body = rows.map((r) => `<tr>${Array.from({ length: columns }, (_, c) => `<td>${esc(String(r[c] ?? ""))}</td>`).join("")}</tr>`).join("");
    return [`${book.SheetNames.length > 1 ? `<h3>${esc(name)}</h3>` : ""}<table>${body}</table>`];
  });
  if (parts.length === 0) throw new Error("This spreadsheet is empty.");
  return { html: parts.join(""), options: { landscape: widest > 5, fitTables: true, fontSize: widest > 14 ? 5 : widest > 9 ? 7 : 9 } };
}

async function epub(file: File): Promise<HtmlDoc> {
  const zip = await openZip(file);
  const parser = new DOMParser();
  const xml = async (path: string) => parser.parseFromString((await zip.file(path)?.async("string")) ?? "", "application/xml");
  const opfPath = (await xml("META-INF/container.xml")).getElementsByTagNameNS("*", "rootfile")[0]?.getAttribute("full-path");
  if (!opfPath) throw new Error("This is not a valid EPUB, or it is copy-protected.");
  const opf = await xml(opfPath);
  const at = (from: string, href: string) => decodeURIComponent(new URL(href, `http://x/${from}`).pathname.slice(1));
  const items = new Map(Array.from(opf.getElementsByTagNameNS("*", "item")).map((i) => [i.getAttribute("id"), at(opfPath, i.getAttribute("href") ?? "")]));
  let html = "";
  for (const ref of Array.from(opf.getElementsByTagNameNS("*", "itemref"))) {
    const path = items.get(ref.getAttribute("idref"));
    const chapter = path && (await zip.file(path)?.async("string"));
    if (!chapter) continue;
    const doc = parser.parseFromString(chapter, "text/html");
    for (const img of Array.from(doc.querySelectorAll("img, image"))) {
      const src = img.getAttribute("src") ?? img.getAttribute("href") ?? img.getAttribute("xlink:href") ?? "";
      const picture = src && !src.startsWith("data:") ? zip.file(at(path, src)) : null;
      if (!picture) continue;
      const ext = src.split(".").pop()?.toLowerCase();
      const type = ext === "svg" ? "svg+xml" : ext === "jpg" ? "jpeg" : ext;
      const el = doc.createElement("img");
      el.setAttribute("src", `data:image/${type};base64,${await picture.async("base64")}`);
      (img.closest("svg") ?? img).replaceWith(el);
    }
    html += doc.body.innerHTML;
  }
  return { html };
}

async function odt(file: File): Promise<HtmlDoc> {
  const zip = await openZip(file);
  const content = new DOMParser().parseFromString((await zip.file("content.xml")?.async("string")) ?? "", "application/xml");
  const styles = new Map<string, string>();
  for (const s of Array.from(content.getElementsByTagNameNS("*", "style"))) {
    const css = Array.from(s.children).flatMap((p) => Array.from(p.attributes))
      .filter((a) => ["font-weight", "font-style", "font-size", "color", "text-align"].includes(a.localName) && !a.value.includes("%"))
      .map((a) => `${a.localName}:${a.value === "end" ? "right" : a.value === "start" ? "left" : a.value}`);
    styles.set(s.getAttribute("style:name") ?? "", css.join(";"));
  }
  const tags: Record<string, string> = { p: "p", span: "span", list: "ul", "list-item": "li", table: "table", "table-row": "tr", "table-cell": "td", a: "span" };
  const images: Promise<void>[] = [];
  const sources: string[] = [];
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return esc(node.textContent ?? "");
    const el = node as Element;
    if (el.localName === "s") return " ".repeat(Number(el.getAttribute("text:c") ?? 1));
    if (el.localName === "tab") return "    ";
    if (el.localName === "line-break") return "<br>";
    if (["annotation", "tracked-changes", "sequence-decls", "note"].includes(el.localName)) return "";
    if (el.localName === "image") {
      const path = el.getAttribute("xlink:href") ?? "";
      const i = sources.push("") - 1;
      const picture = zip.file(path.replace(/^\.\//, ""));
      if (picture) images.push(picture.async("base64").then((b) => void (sources[i] = `data:image/${/jpe?g$/i.test(path) ? "jpeg" : /svg$/i.test(path) ? "svg+xml" : "png"};base64,${b}`)));
      return `<img src="@@${i}@@">`;
    }
    const inner = Array.from(el.childNodes).map(walk).join("");
    const tag = el.localName === "h" ? `h${Math.min(6, Number(el.getAttribute("text:outline-level") ?? 1))}` : tags[el.localName];
    if (!tag) return inner;
    const css = styles.get(el.getAttribute("text:style-name") ?? "");
    const span = Number(el.getAttribute("table:number-columns-spanned") ?? 1);
    return `<${tag}${css ? ` style="${esc(css)}"` : ""}${span > 1 ? ` colspan="${span}"` : ""}>${inner || (tag === "p" ? "&nbsp;" : "")}</${tag}>`;
  };
  const body = content.getElementsByTagNameNS("*", "text")[0];
  if (!body) throw new Error("This is not an OpenDocument text file.");
  const html = walk(body);
  await Promise.all(images);
  return { html: html.replace(/@@(\d+)@@/g, (_, i) => sources[Number(i)]) };
}

async function email(file: File): Promise<HtmlDoc> {
  const { default: PostalMime } = await import("postal-mime");
  const mail = await PostalMime.parse(await file.arrayBuffer());
  const people = (list?: { name?: string; address?: string }[]) => (list ?? []).map((p) => (p.name ? `${p.name} <${p.address ?? ""}>` : (p.address ?? ""))).join(", ");
  const rows: [string, string][] = [
    ["From", people(mail.from ? [mail.from] : [])], ["To", people(mail.to)], ["Cc", people(mail.cc)],
    ["Date", mail.date ? new Date(mail.date).toLocaleString() : ""], ["Subject", mail.subject ?? ""],
    ["Attachments", mail.attachments.filter((a) => a.disposition !== "inline").map((a) => a.filename ?? "unnamed").join(", ")],
  ];
  let body = mail.html ?? textHtml(mail.text ?? "");
  for (const a of mail.attachments) {
    if (!a.contentId || !a.mimeType.startsWith("image/")) continue;
    const bytes = typeof a.content === "string" ? new TextEncoder().encode(a.content) : new Uint8Array(a.content);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    body = body.replaceAll(`cid:${a.contentId.replace(/[<>]/g, "")}`, `data:${a.mimeType};base64,${btoa(binary)}`);
  }
  return { html: rows.filter(([, v]) => v).map(([k, v]) => `<p style="margin:0"><b>${k}:</b> ${esc(v)}</p>`).join("") + "<p>&nbsp;</p>" + body };
}

/** UYAP documents (Turkish courts): a ZIP whose content.xml holds the plain text in one CDATA block. */
async function udf(file: File): Promise<HtmlDoc> {
  const xml = await (await openZip(file)).file("content.xml")?.async("string");
  const text = xml && new DOMParser().parseFromString(xml, "application/xml").getElementsByTagName("content")[0]?.textContent;
  if (!text) throw new Error("No text found in this UDF file.");
  return { html: textHtml(text) };
}

const TO_HTML: Record<string, (f: File) => Promise<HtmlDoc>> = {
  docx, xlsx: sheet, xls: sheet, ods: sheet, csv: sheet, epub, odt, eml: email, udf,
  doc: async (f) => ({ html: textHtml(await (await import("./legacy-office")).readDoc(f)) }),
  ppt: async (f) => ({ html: (await (await import("./legacy-office")).readPpt(f)).map((s, i) => `<h3>Slide ${i + 1}</h3>${textHtml(s)}`).join("") }),
  rtf: async (f) => ({ html: rtfToHtml(new TextDecoder("windows-1252").decode(await f.arrayBuffer())) }),
  txt: async (f) => ({ html: textHtml(await readText(f)) }),
  html: async (f) => ({ html: await readText(f) }),
  htm: async (f) => ({ html: await readText(f) }),
  md: async (f) => ({ html: await (await import("marked")).marked.parse(await readText(f)) }),
};
const SLIDES: Record<string, "pptx" | "odf" | "ofd"> = { pptx: "pptx", odp: "odf", odg: "odf", ofd: "ofd" };

/** One PDF blob per file; null means the print dialog was opened for a script our fonts lack. */
export async function anyToPdf(file: File, progress: Progress): Promise<Blob | null> {
  const ext = extension(file);
  if (ext === "pdf") return file;
  if (SLIDES[ext]) return (await import("./slides")).slidesToPdf(file, SLIDES[ext], progress);
  const read = TO_HTML[ext];
  if (read) {
    const { html, options } = await read(file);
    return htmlToPdf(html, options);
  }
  if (file.type.startsWith("image/") || /^(heic|heif|tiff?|svg)$/.test(ext)) return (await imagesToPdf([file], "a4", 24)).blob;
  throw new Error(`${file.name}: .${ext} files are not supported.`);
}

export async function convertToPdf(files: File[], progress: Progress): Promise<ToolResult> {
  const out: { name: string; blob: Blob }[] = [];
  const printed: string[] = [];
  for (const [i, file] of files.entries()) {
    progress(`Converting ${i + 1} of ${files.length}`);
    const blob = await anyToPdf(file, progress);
    if (blob) out.push({ name: `${baseName(file.name)}.pdf`, blob });
    else printed.push(file.name);
  }
  return {
    files: out,
    report: printed.length ? `${printed.join(", ")}: this text uses a script our built-in fonts do not cover, so your browser's print dialog was opened. Choose "Save as PDF" there.` : undefined,
  };
}
