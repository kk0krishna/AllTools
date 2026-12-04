import { saveAs } from "file-saver";

/** localStorage JSON helpers for the office tools. Everything stays on this device. */

export function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Returns false when the browser refuses the write (quota full, private mode). */
export function saveJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function safeFileName(name: string, fallback: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80);
  return cleaned || fallback;
}

export function downloadBlob(blob: Blob, fileName: string) {
  saveAs(blob, fileName);
}

/** Opens the browser print dialog for an HTML fragment; the user can "Save as PDF". */
export function printHtml(title: string, bodyHtml: string, css = "") {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) return false;
  const esc = title.replace(/[<&>]/g, (ch) => ({ "<": "&lt;", "&": "&amp;", ">": "&gt;" })[ch] ?? ch);
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc}</title><style>
    body{font:12pt/1.55 Georgia,serif;color:#111;margin:2cm;max-width:none}
    h1,h2,h3{font-family:system-ui,sans-serif;line-height:1.2}
    table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 8px;vertical-align:top}
    th{background:#eee}img{max-width:100%}blockquote{border-left:3px solid #999;margin-left:0;padding-left:1em;color:#444}
    pre{background:#f3f3f3;padding:8px;white-space:pre-wrap}mark{background:#fff27a}${css}
  </style></head><body>${bodyHtml}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400); // let images lay out first
  return true;
}
