import React from "react";
import { ToolEntry } from "@/tools/registry";
import { PdfToolkitTool } from ".";

export const pdfToolkitEntry: ToolEntry = {
  metadata: {
    name: "PDF Toolkit",
    description: "Over 110 free PDF tools: edit, sign, merge, split, convert to and from Word, Excel and JPG, OCR, protect and redact. Private, in your browser.",
    category: "everyday",
    slug: "pdf-toolkit",
    keywords: [
      "compress pdf",
      "pdf compressor",
      "reduce pdf size",
      "merge pdf",
      "split pdf",
      "reorder pdf pages",
      "delete pdf pages",
      "rotate pdf",
      "jpg to pdf",
      "pdf to jpg",
      "add page numbers to pdf",
      "watermark pdf",
      "edit pdf",
      "sign pdf",
      "fill pdf form",
      "word to pdf",
      "pdf to word",
      "pdf to excel",
      "unlock pdf",
      "protect pdf",
      "redact pdf",
      "pdf ocr",
      "create invoice",
    ],
    hideHeader: true,
  },
  component: PdfToolkitTool,
  content: () => (
    <>
      <h2>All PDF jobs in one place</h2>
      <p>
        Every tool runs on your device. Files are never uploaded, so it is safe for certificates, ID scans and medical
        reports. Star the tools you use most; they move to the top.
      </p>
      <h3>What it can do</h3>
      <ul>
        <li><strong>Edit:</strong> write, draw, highlight, comment, add pictures and signatures, fill in forms, rearrange pages.</li>
        <li><strong>Organize:</strong> merge, split, rotate, extract, delete and reorder pages, make booklets and posters.</li>
        <li><strong>Convert to PDF:</strong> Word, Excel, PowerPoint, OpenDocument, pictures, e-mails, e-books, Markdown and more.</li>
        <li><strong>Convert from PDF:</strong> Word, Excel, PowerPoint, OpenDocument, RTF, EPUB, HTML, Markdown, text and pictures.</li>
        <li><strong>Security:</strong> add or remove passwords, black out text for good, remove metadata, verify signatures.</li>
        <li><strong>Optimize:</strong> smaller files down to an exact KB limit, OCR for scans, repair, grayscale, web optimization, PDF/A archive copies.</li>
        <li><strong>Invoices:</strong> create invoices with a live preview and e-invoices (ZUGFeRD / Factur-X).</li>
      </ul>
      <h3>Good to know</h3>
      <ul>
        <li>Conversions keep the text, structure and pictures. Complicated layouts are simplified.</li>
        <li>Blacked-out pages are saved as pictures, so the hidden text cannot be copied or recovered.</li>
        <li>OCR downloads its language data once from the internet; your document stays on your device.</li>
      </ul>
    </>
  ),
};
