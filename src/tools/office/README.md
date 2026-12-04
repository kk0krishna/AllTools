# Office tools

Docs, Sheets, Slides and Notes. All run in the browser; nothing is uploaded.

| Tool | Folder | Open-source core | Files in | Files out |
|---|---|---|---|---|
| Docs | `docs-editor/` | TipTap 3, docx, mammoth | .docx .html .txt | .docx .html PDF (print) |
| Sheets | `spreadsheet/` | Fortune-sheet, ExcelJS | .xlsx .csv | .xlsx .csv |
| Slides | `slides/` | PptxGenJS | — | .pptx |
| Notes | `notes/` | TipTap 3 | backup .json | .html, backup .json |

## Shared code (`shared/`)

- `RichTextEditor.tsx`: `useRichEditor()` (TipTap config) and `RichToolbar`. Docs and Notes use both.
- `storage.ts`: localStorage JSON helpers, file download, print-to-PDF.
- `ClientOnly.tsx`: renders the tool only in the browser. Every office tool starts from localStorage, which the static prerender cannot read, so the `metadata.tsx` of each tool wraps its component in it.

## Storage keys

`toolverse.office.docs`, `.sheets`, `.slides`, `.notes`. Each tool debounces saves and shows a status line; a failed write (quota) says so.

## Heavy libraries

`docx`, `mammoth`, `exceljs` and `pptxgenjs` load with `import()` on first export/open. Fortune-sheet loads through `next/dynamic` (`ssr: false`) in `spreadsheet/index.tsx` together with its CSS.

## Tests

`spreadsheet/csv.check.ts` is an assert-based self-check for the CSV parser: `node src/tools/office/spreadsheet/csv.check.ts`. It is excluded from `tsc` (it imports with a `.ts` extension for Node type stripping).

## Known limits / ideas

- Docs: page size, headers/footers, comments and track changes are not modelled. Image export to .docx uses a fixed 480×320 size.
- Sheets: no charts or pivot tables; old .xls is not read.
- Slides: text-only layouts; no image upload or .pptx import yet.
- Notes: no sync; backup/restore moves notes between devices.
