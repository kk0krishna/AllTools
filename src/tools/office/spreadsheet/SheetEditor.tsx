"use client";

import { Workbook } from "@fortune-sheet/react";
import type { Sheet } from "@fortune-sheet/core";
import "@fortune-sheet/react/dist/index.css";

/** Client-only wrapper so the canvas grid and its CSS load only on the Sheets page. */
export default function SheetEditor({ data, onChange }: { data: Sheet[]; onChange: (s: Sheet[]) => void }) {
  return <Workbook data={data} onChange={onChange} showFormulaBar lang="en" />;
}
