import { canvasToBlob } from "@/lib/pdfjs";
import { pdfBlob } from "../engine";

const BLOCKED = "script,style,iframe,object,embed,link,meta,base,form,input,button,video,audio,canvas,noscript,template";

const blobToDataUri = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error("Picture could not be read."));
    r.readAsDataURL(blob);
  });

/** pdfmake only takes PNG and JPEG; other embedded pictures are redrawn as PNG. */
async function toPngUri(src: string): Promise<string | null> {
  if (/^data:image\/(png|jpe?g);base64,/i.test(src)) return src;
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || 600;
    canvas.height = img.naturalHeight || 400;
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await blobToDataUri(await canvasToBlob(canvas, "image/png"));
  } catch {
    return null;
  }
}

/**
 * Documents and e-mails come from strangers: drop everything active, and every picture that
 * would be fetched from the internet (tracking pixels would reveal who opened the file).
 */
export async function cleanHtml(html: string): Promise<string> {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll(BLOCKED).forEach((n) => n.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const a of Array.from(el.attributes)) {
      if (/^on/i.test(a.name) || a.name === "srcset" || (a.name === "href" && !/^(https?:|mailto:)/i.test(a.value)) || (a.name === "style" && /url\s*\(|expression/i.test(a.value))) {
        el.removeAttribute(a.name);
      }
    }
  });
  for (const img of Array.from(doc.querySelectorAll("img"))) {
    const src = img.getAttribute("src") ?? "";
    const uri = src.startsWith("data:image/") ? await toPngUri(src) : null;
    if (uri) img.setAttribute("src", uri);
    else img.remove();
  }
  return doc.body.innerHTML;
}

export interface HtmlPdfOptions {
  landscape?: boolean;
  fontSize?: number;
  /** Spreadsheets: share the page width between all columns. */
  fitTables?: boolean;
  css?: string;
}

/** The bundled Roboto font covers Latin, Greek and Cyrillic. */
const COVERED = /^[\u0000-ɏəʻ-˝̀-̣̃̉΄-ώЀ-ԓḀ-ỿ -⁯₠-₿℅ℓ№™Ω℮⅛-⅞∂∆∏∑−√∞∫≈≠≤≥◊﻿�]*$/;

/** Print through the browser, which has fonts for every script. No scripts run and nothing is loaded in this frame. */
function printInFrame(body: string, o: HtmlPdfOptions) {
  document.getElementById("pdf-toolkit-print")?.remove();
  const frame = document.createElement("iframe");
  frame.id = "pdf-toolkit-print";
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  frame.onload = () => frame.contentWindow?.print();
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>
    @page{size:A4 ${o.landscape ? "landscape" : "portrait"};margin:15mm}body{font:${o.fontSize ?? 11}pt/1.45 system-ui,sans-serif;color:#111}
    img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:3px 6px;vertical-align:top}pre{white-space:pre-wrap}${o.css ?? ""}</style></head><body>${body}</body></html>`;
  document.body.appendChild(frame);
}

interface PdfNode {
  image?: string;
  fit?: [number, number];
  table?: { body: unknown[][]; widths?: string[] };
  layout?: unknown;
  stack?: PdfNode[];
  text?: unknown;
  columns?: PdfNode[];
  ul?: PdfNode[];
  ol?: PdfNode[];
  width?: number;
  height?: number;
}

/** Keep pictures and tables inside the page. */
function fitNodes(node: unknown, width: number, fitTables: boolean) {
  if (Array.isArray(node)) return node.forEach((n) => fitNodes(n, width, fitTables));
  if (!node || typeof node !== "object") return;
  const n = node as PdfNode;
  if (n.image) {
    n.fit = [Math.min(width, n.width ?? width), Math.min(680, n.height ?? 680)];
    delete n.width;
    delete n.height;
  }
  if (n.table) {
    if (fitTables) n.table.widths = Array(Math.max(...n.table.body.map((r) => r.length))).fill("*");
    n.table.body.forEach((r) => fitNodes(r, width / Math.max(1, r.length), fitTables));
  }
  [n.stack, n.text, n.columns, n.ul, n.ol].forEach((c) => fitNodes(c, width, fitTables));
}

/** HTML → PDF with real, selectable text. Returns null when the script needs the browser's print dialog instead. */
export async function htmlToPdf(html: string, o: HtmlPdfOptions = {}): Promise<Blob | null> {
  const body = await cleanHtml(html);
  const text = new DOMParser().parseFromString(body, "text/html").body.textContent ?? "";
  if (!text.trim() && !body.includes("<img")) throw new Error("This document is empty.");
  if (!COVERED.test(text)) {
    printInFrame(body, o);
    return null;
  }
  const [{ default: pdfMake }, { default: vfs }, { default: htmlToPdfmake }] = await Promise.all([
    import("pdfmake/build/pdfmake"), import("pdfmake/build/vfs_fonts"), import("html-to-pdfmake"),
  ]);
  pdfMake.addVirtualFileSystem(vfs);
  const margin = 42;
  const content = htmlToPdfmake(body, { window, ignoreStyles: ["font-family", "line-height"], removeExtraBlanks: true });
  fitNodes(content, (o.landscape ? 841.89 : 595.28) - margin * 2, Boolean(o.fitTables));
  const buffer = await pdfMake.createPdf({
    content: content as never,
    pageSize: "A4",
    pageOrientation: o.landscape ? "landscape" : "portrait",
    pageMargins: margin,
    defaultStyle: { fontSize: o.fontSize ?? 11 },
  }).getBuffer();
  return pdfBlob(new Uint8Array(buffer));
}
