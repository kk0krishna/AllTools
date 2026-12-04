"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Sheet } from "@fortune-sheet/core";
import { FilePlus2, FolderOpen, FileDown, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBlob, loadJson, safeFileName, saveJson } from "../shared/storage";
import { blankSheet, compactSheets, csvToSheet, sheetToCsv, sheetsToXlsx, xlsxToSheets } from "./xlsx-io";

const SheetEditor = dynamic(() => import("./SheetEditor"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> Loading spreadsheet…
    </div>
  ),
});

const STORAGE_KEY = "toolverse.office.sheets";
const SAVE_DELAY_MS = 800;

interface StoredBook { title: string; sheets: Sheet[] }

const STARTER: StoredBook = {
  title: "Untitled spreadsheet",
  sheets: [{
    ...blankSheet(),
    celldata: [
      { r: 0, c: 0, v: { v: "Item", m: "Item", bl: 1 } },
      { r: 0, c: 1, v: { v: "Qty", m: "Qty", bl: 1 } },
      { r: 0, c: 2, v: { v: "Price", m: "Price", bl: 1 } },
      { r: 0, c: 3, v: { v: "Total", m: "Total", bl: 1 } },
      { r: 1, c: 0, v: { v: "Notebook", m: "Notebook" } },
      { r: 1, c: 1, v: { v: 3, m: "3", ct: { fa: "General", t: "n" } } },
      { r: 1, c: 2, v: { v: 40, m: "40", ct: { fa: "General", t: "n" } } },
      { r: 1, c: 3, v: { f: "=B2*C2", v: 120, m: "120" } },
      { r: 2, c: 0, v: { v: "Pen", m: "Pen" } },
      { r: 2, c: 1, v: { v: 10, m: "10", ct: { fa: "General", t: "n" } } },
      { r: 2, c: 2, v: { v: 15, m: "15", ct: { fa: "General", t: "n" } } },
      { r: 2, c: 3, v: { f: "=B3*C3", v: 150, m: "150" } },
      { r: 3, c: 2, v: { v: "Sum", m: "Sum", bl: 1 } },
      { r: 3, c: 3, v: { f: "=SUM(D2:D3)", v: 270, m: "270", bl: 1 } },
    ],
  }],
};

export function Spreadsheet() {
  const [initial] = useState(() => loadJson<StoredBook>(STORAGE_KEY, STARTER));
  const [title, setTitle] = useState(initial.title);
  const [book, setBook] = useState({ sheets: initial.sheets, version: 0 });
  const [status, setStatus] = useState("Saved on this device");
  const [busy, setBusy] = useState(false);
  const latest = useRef<Sheet[]>(initial.sheets);
  const titleRef = useRef(title);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const scheduleSave = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const ok = saveJson(STORAGE_KEY, { title: titleRef.current, sheets: compactSheets(latest.current) });
      setStatus(ok ? "Saved on this device" : "Not saved: browser storage is full. Export a copy.");
    }, SAVE_DELAY_MS);
  };

  const onChange = (sheets: Sheet[]) => {
    latest.current = sheets;
    scheduleSave();
  };

  // Remounting the grid (via version key) is how fortune-sheet takes a whole new workbook.
  const replaceBook = (sheets: Sheet[], newTitle: string) => {
    latest.current = sheets;
    titleRef.current = newTitle;
    setTitle(newTitle);
    setBook((b) => ({ sheets, version: b.version + 1 }));
    scheduleSave();
  };

  const fileBase = safeFileName(title, "spreadsheet");
  const activeSheet = () => latest.current.find((s) => s.status === 1) ?? latest.current[0];

  const openFile = async (file: File) => {
    setBusy(true);
    try {
      const name = file.name.replace(/\.[^.]+$/, "");
      const sheets = /\.csv$/i.test(file.name)
        ? [csvToSheet(await file.text(), name.slice(0, 31))]
        : await xlsxToSheets(await file.arrayBuffer());
      replaceBook(sheets, name);
    } catch {
      setStatus("Could not read that file. Use .xlsx or .csv (old .xls is not supported).");
    } finally {
      setBusy(false);
    }
  };

  const exportXlsx = async () => {
    setBusy(true);
    try {
      downloadBlob(await sheetsToXlsx(latest.current), `${fileBase}.xlsx`);
    } catch {
      setStatus("Excel export failed. Try CSV instead.");
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const sheet = activeSheet();
    if (!sheet) return;
    downloadBlob(new Blob(["﻿" + sheetToCsv(sheet)], { type: "text/csv;charset=utf-8" }), `${fileBase}-${safeFileName(sheet.name, "sheet")}.csv`);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <input
          value={title}
          onChange={(e) => { setTitle(e.target.value); titleRef.current = e.target.value; scheduleSave(); }}
          aria-label="Spreadsheet title"
          className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none"
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => window.confirm("Start a new spreadsheet? The current one will be replaced (export it first to keep a copy).") && replaceBook([blankSheet()], "Untitled spreadsheet")}
        >
          <FilePlus2 /> New
        </Button>
        <Button variant="ghost" size="sm" onClick={() => fileInput.current?.click()} disabled={busy}><FolderOpen /> Open</Button>
        <input
          ref={fileInput}
          type="file"
          accept=".xlsx,.csv"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void openFile(f); e.target.value = ""; }}
        />
        <Button variant="outline" size="sm" onClick={exportXlsx} disabled={busy}><FileDown /> .xlsx</Button>
        <Button variant="outline" size="sm" onClick={exportCsv}><FileText /> .csv</Button>
      </div>
      <div className="relative h-[72vh] min-h-[420px]">
        <SheetEditor key={book.version} data={book.sheets} onChange={onChange} />
      </div>
      <div className="border-t border-border px-3 py-1.5 text-xs text-muted-foreground" aria-live="polite">{status}</div>
    </div>
  );
}
