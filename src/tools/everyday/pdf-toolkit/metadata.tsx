import React from "react";
import { ToolEntry } from "@/tools/registry";
import { PdfToolkitTool } from ".";

export const pdfToolkitEntry: ToolEntry = {
  metadata: {
    name: "PDF Toolkit",
    description: "Merge, split, reorder, delete, rotate, number, watermark and convert PDFs privately in your browser.",
    category: "everyday",
    slug: "pdf-toolkit",
    keywords: [
      "merge pdf",
      "split pdf",
      "reorder pdf pages",
      "delete pdf pages",
      "rotate pdf",
      "jpg to pdf",
      "pdf to jpg",
      "add page numbers to pdf",
      "watermark pdf",
    ],
    hideHeader: true,
  },
  component: PdfToolkitTool,
  content: () => (
    <>
      <h2>PDF Toolkit</h2>
      <p>
        Nine everyday PDF jobs in one place. Everything runs on your device: files are never uploaded, so it is safe for
        certificates, ID scans and medical reports.
      </p>
      <h3>What it can do</h3>
      <ul>
        <li><strong>Merge:</strong> combine PDFs and set their order before joining.</li>
        <li><strong>Split:</strong> save each page as a separate PDF, downloaded as a ZIP.</li>
        <li><strong>Extract / Reorder:</strong> type pages like <code>3,1,2</code> or <code>5-</code> to pick or reorder them.</li>
        <li><strong>Delete pages:</strong> drop blank or unwanted pages.</li>
        <li><strong>Rotate:</strong> turn all pages, or only the ones you list.</li>
        <li><strong>Images to PDF:</strong> phone photos and scans become one PDF on A4, Letter or image-sized pages.</li>
        <li><strong>PDF to images:</strong> export pages as JPG or PNG at 72, 150 or 300 DPI.</li>
        <li><strong>Page numbers and watermark:</strong> stamp numbers or a diagonal label on every page.</li>
      </ul>
      <p>Need a smaller file? Use the PDF Compressor.</p>
    </>
  ),
};
