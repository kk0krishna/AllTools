import type { Cell, CellWithRowAndCol, Sheet } from "@fortune-sheet/core";
import { parseCsv, toCsv } from "./csv";

/** Converts between fortune-sheet's sheet model and .xlsx / .csv files, in the browser. */

type Primitive = string | number | boolean;

/** Non-empty cells of a sheet, whether it carries a live `data` matrix or saved `celldata`. */
export function cellsOf(sheet: Sheet): CellWithRowAndCol[] {
  if (!sheet.data) return (sheet.celldata ?? []).filter((c) => c.v != null);
  const out: CellWithRowAndCol[] = [];
  sheet.data.forEach((row, r) => row?.forEach((v, c) => { if (v != null) out.push({ r, c, v }); }));
  return out;
}

/** Compact form for storage: drops the dense `data` matrix in favour of `celldata`. */
export function compactSheets(sheets: Sheet[]): Sheet[] {
  return sheets.map(({ data: _data, ...rest }) => ({ ...rest, celldata: cellsOf({ ...rest, data: _data }) }));
}

const argb = (hex?: string) => (hex && /^#[0-9a-f]{6}$/i.test(hex) ? `FF${hex.slice(1).toUpperCase()}` : undefined);
const hexOf = (a?: string) => (a && /^[0-9a-f]{8}$/i.test(a) ? `#${a.slice(2)}` : undefined);

export async function sheetsToXlsx(sheets: Sheet[]): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "ToolVerse Sheets";

  for (const sheet of sheets) {
    const ws = wb.addWorksheet(sheet.name.slice(0, 31) || "Sheet");
    for (const { r, c, v } of cellsOf(sheet)) {
      if (!v || v.mc && !("rs" in v.mc)) continue; // merged-away cells carry no value
      const cell = ws.getCell(r + 1, c + 1);
      const raw = v.v;
      cell.value = v.f
        ? { formula: v.f.replace(/^=/, ""), result: raw as Primitive | undefined }
        : raw ?? (v.m != null ? String(v.m) : null);
      if (v.ct?.fa && v.ct.fa !== "General") cell.numFmt = v.ct.fa;
      cell.font = {
        bold: v.bl === 1, italic: v.it === 1, strike: v.cl === 1, underline: v.un === 1,
        size: typeof v.fs === "number" ? v.fs : undefined,
        color: argb(v.fc) ? { argb: argb(v.fc) } : undefined,
      };
      if (argb(v.bg)) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(v.bg) } };
      const horizontal = ({ 0: "center", 1: "left", 2: "right" } as const)[v.ht as 0 | 1 | 2];
      if (horizontal) cell.alignment = { horizontal };
    }
    for (const m of Object.values(sheet.config?.merge ?? {})) {
      ws.mergeCells(m.r + 1, m.c + 1, m.r + m.rs, m.c + m.cs);
    }
    for (const [col, px] of Object.entries(sheet.config?.columnlen ?? {})) {
      ws.getColumn(Number(col) + 1).width = Math.max(4, px / 7); // ~7px per character width
    }
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

function toFortuneCell(value: unknown): Cell | null {
  if (value == null) return null;
  if (value instanceof Date) return { v: value.toISOString().slice(0, 10), m: value.toISOString().slice(0, 10) };
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    if ("formula" in o || "sharedFormula" in o) {
      const result = o.result instanceof Date ? o.result.toISOString().slice(0, 10)
        : typeof o.result === "object" ? undefined : (o.result as Primitive | undefined);
      return { f: `=${String(o.formula ?? o.sharedFormula)}`, v: result, m: result == null ? undefined : String(result) };
    }
    if (Array.isArray(o.richText)) {
      const text = (o.richText as { text: string }[]).map((t) => t.text).join("");
      return { v: text, m: text };
    }
    if ("text" in o) return { v: String(o.text), m: String(o.text) };
    if ("error" in o) return { v: String(o.error), m: String(o.error) };
    return null;
  }
  const v = value as Primitive;
  return { v, m: String(v), ct: typeof v === "number" ? { fa: "General", t: "n" } : { fa: "General", t: "g" } };
}

export async function xlsxToSheets(buffer: ArrayBuffer): Promise<Sheet[]> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const sheets: Sheet[] = [];

  wb.eachSheet((ws, idx) => {
    const celldata: CellWithRowAndCol[] = [];
    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
        if (cell.isMerged && cell.master !== cell) return;
        const v = toFortuneCell(cell.value);
        if (!v) return;
        if (cell.font?.bold) v.bl = 1;
        if (cell.font?.italic) v.it = 1;
        const fc = hexOf(cell.font?.color?.argb);
        if (fc) v.fc = fc;
        const fill = cell.fill?.type === "pattern" ? hexOf(cell.fill.fgColor?.argb) : undefined;
        if (fill) v.bg = fill;
        celldata.push({ r: rowNumber - 1, c: colNumber - 1, v });
      });
    });
    const merge: NonNullable<Sheet["config"]>["merge"] = {};
    // exceljs keeps merge ranges like "A1:C2" on the model.
    for (const range of (ws.model as { merges?: string[] }).merges ?? []) {
      const [a, b] = range.split(":").map((ref) => ws.getCell(ref));
      const m = { r: Number(a.row) - 1, c: Number(a.col) - 1, rs: Number(b.row) - Number(a.row) + 1, cs: Number(b.col) - Number(a.col) + 1 };
      merge[`${m.r}_${m.c}`] = m;
      const head = celldata.find((x) => x.r === m.r && x.c === m.c);
      if (head?.v) head.v.mc = { r: m.r, c: m.c, rs: m.rs, cs: m.cs };
      else celldata.push({ r: m.r, c: m.c, v: { mc: { r: m.r, c: m.c, rs: m.rs, cs: m.cs } } });
    }
    sheets.push({ id: `s${idx}-${Date.now()}`, name: ws.name, order: sheets.length, status: sheets.length ? 0 : 1, celldata, config: { merge } });
  });
  return sheets.length ? sheets : [blankSheet()];
}

export function blankSheet(name = "Sheet1"): Sheet {
  return { id: `s-${Date.now()}`, name, order: 0, status: 1, celldata: [] };
}

export function csvToSheet(text: string, name: string): Sheet {
  const celldata: CellWithRowAndCol[] = [];
  parseCsv(text).forEach((row, r) => row.forEach((raw, c) => {
    if (raw === "") return;
    const num = raw.trim() !== "" && Number.isFinite(Number(raw)) ? Number(raw) : null;
    celldata.push({ r, c, v: num === null ? { v: raw, m: raw } : { v: num, m: raw, ct: { fa: "General", t: "n" } } });
  }));
  return { ...blankSheet(name), celldata };
}

export function sheetToCsv(sheet: Sheet): string {
  const grid: Primitive[][] = [];
  for (const { r, c, v } of cellsOf(sheet)) {
    (grid[r] ??= [])[c] = (v?.m ?? v?.v ?? "") as Primitive;
  }
  return toCsv(Array.from(grid, (row) => Array.from(row ?? [], (x) => x ?? "")));
}
