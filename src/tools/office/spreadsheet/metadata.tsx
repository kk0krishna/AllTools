import type { ToolEntry } from "@/tools/registry";
import { ClientOnly } from "../shared/ClientOnly";
import { Spreadsheet } from "./index";

export const spreadsheetEntry: ToolEntry = {
  metadata: {
    name: "Sheets – Spreadsheet",
    description: "An Excel-style spreadsheet with formulas, formatting and multiple sheets. Open and export .xlsx or .csv, all in your browser.",
    category: "office",
    slug: "sheets",
    keywords: ["online spreadsheet", "free excel alternative", "xlsx editor", "open excel online", "csv editor", "spreadsheet formulas"],
  },
  component: () => <ClientOnly><Spreadsheet /></ClientOnly>,
  content: () => (
    <>
      <h2>A spreadsheet without the install</h2>
      <p>Sheets works like Excel: type values, start a cell with <code>=</code> for a formula, format cells, merge, freeze panes and add sheets with the tabs at the bottom. Your workbook is saved in this browser.</p>
      <h3>Formulas</h3>
      <p>Common functions such as <code>SUM</code>, <code>AVERAGE</code>, <code>IF</code>, <code>VLOOKUP</code>, <code>COUNTIF</code>, <code>ROUND</code> and date and text functions are supported.</p>
      <h3>Files</h3>
      <ul>
        <li><strong>Open</strong> <code>.xlsx</code> (values, formulas, bold, italic, colours, merges) or <code>.csv</code>.</li>
        <li><strong>Export</strong> the whole workbook to <code>.xlsx</code>, or the current sheet to <code>.csv</code>.</li>
        <li>Charts, pivot tables, macros and the old <code>.xls</code> format are not supported.</li>
      </ul>
      <p>Built on the open-source <a href="https://github.com/ruilisi/fortune-sheet">Fortune-sheet</a> and <a href="https://github.com/exceljs/exceljs">ExcelJS</a> libraries.</p>
    </>
  ),
};
