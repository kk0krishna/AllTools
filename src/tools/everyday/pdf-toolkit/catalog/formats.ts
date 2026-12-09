import { IMAGES } from "../types";

/** File types "Convert to PDF" reads: tile label → accept string. Order is the order of the tiles. */
export const TO_PDF: [label: string, accept: string, words?: string][] = [
  ["Word", ".docx,.doc,.odt,.rtf", "document docx doc"],
  ["PowerPoint", ".pptx,.ppt,.odp", "presentation slides"],
  ["Excel", ".xlsx,.xls,.ods,.csv", "spreadsheet table csv"],
  ["JPG", "image/jpeg,.jpg,.jpeg", "jpeg photo"],
  ["PNG", "image/png,.png"],
  ["WEBP", "image/webp,.webp"],
  ["HEIC", ".heic,.heif", "iphone photo heif"],
  ["SVG", "image/svg+xml,.svg"],
  ["TIFF", "image/tiff,.tif,.tiff"],
  ["DOCX", ".docx"],
  ["PPTX", ".pptx"],
  ["XLSX", ".xlsx"],
  ["DOC", ".doc"],
  ["PPT", ".ppt"],
  ["XLS", ".xls"],
  ["ODT", ".odt", "libreoffice openoffice"],
  ["ODG", ".odg", "libreoffice draw"],
  ["ODS", ".ods", "libreoffice calc"],
  ["ODP", ".odp", "libreoffice impress"],
  ["Text", ".txt,text/plain", "txt"],
  ["RTF", ".rtf"],
  ["EPUB", ".epub", "ebook"],
  ["Markdown", ".md", "md"],
  ["HTML", ".html,.htm", "webpage website url"],
  ["EML", ".eml", "email mail message"],
  ["UDF", ".udf", "uyap"],
  ["OFD", ".ofd"],
];

export const TO_PDF_ACCEPT = [IMAGES, ".docx,.doc,.odt,.rtf,.pptx,.ppt,.odp,.odg,.xlsx,.xls,.ods,.csv,.txt,.md,.epub,.html,.htm,.eml,.udf,.ofd"].join(",");

/** Limits people should know before they trust the result. */
export const TO_PDF_NOTES: Record<string, string> = {
  Word: "Text, headings, lists, tables and pictures are kept. Page layout, headers and footers are simplified.",
  DOCX: "Text, headings, lists, tables and pictures are kept. Page layout, headers and footers are simplified.",
  DOC: "From old .doc files only the text is taken over. For the full layout, save it as .docx first.",
  PPT: "From old .ppt files only the text is taken over. For the full slides, save it as .pptx first.",
  PowerPoint: "Slides become pictures. Charts, SmartArt and animations are not drawn. From old .ppt files only the text is taken over.",
  PPTX: "Slides become pictures. Charts, SmartArt and animations are not drawn.",
  Excel: "Cell values are kept as a table. Charts, colours and formulas are not.",
  HTML: "In your browser, open the page and choose Save page as (Ctrl+S), then pick the saved file here. Pictures from the internet are left out to protect your privacy.",
};
