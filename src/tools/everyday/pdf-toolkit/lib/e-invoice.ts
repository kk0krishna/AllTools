import { AFRelationship, PDFDocument } from "pdf-lib";
import { baseName, pdfBlob, type OutputFile } from "../engine";
import type { ToolResult } from "../types";
import { withPdfjs } from "./extract";
import { htmlToPdf } from "./html-to-pdf";
import { checkInvoice, invoiceHtml, money, parseInvoice, toCii, totalsOf, type Invoice, type ParsedInvoice } from "./invoice";
import { markAsPdfA, missingFonts } from "./pdfa";

async function embedXml(pdf: Blob, inv: Invoice): Promise<{ blob: Blob; missing: string[] }> {
  const doc = await PDFDocument.load(await pdf.arrayBuffer(), { updateMetadata: false });
  const now = new Date();
  await doc.attach(new TextEncoder().encode(toCii(inv)), "factur-x.xml", {
    mimeType: "text/xml", description: "Factur-X / ZUGFeRD invoice data", afRelationship: AFRelationship.Alternative, creationDate: now, modificationDate: now,
  });
  doc.setTitle(`Invoice ${inv.number}`);
  doc.setAuthor(inv.seller.name);
  markAsPdfA(doc, 3, true);
  return { blob: pdfBlob(await doc.save({ useObjectStreams: true })), missing: missingFonts(doc) };
}

const invoiceName = (inv: Invoice) => `invoice_${inv.number.replace(/[^\w-]+/g, "_") || "draft"}`;

export async function invoicePdf(inv: Invoice, electronic: boolean, accent: string): Promise<OutputFile[] | null> {
  if (electronic) {
    const problems = checkInvoice(inv);
    if (problems.length) throw new Error(`Please complete the e-invoice: ${problems.join(" ")}`);
  }
  const pdf = await htmlToPdf(invoiceHtml(inv, accent));
  if (!pdf) return null;
  const name = invoiceName(inv);
  if (!electronic) return [{ name: `${name}.pdf`, blob: pdf }];
  return [
    { name: `${name}.pdf`, blob: (await embedXml(pdf, inv)).blob },
    { name: `${name}.xml`, blob: new Blob([toCii(inv)], { type: "application/xml" }) },
  ];
}

/** Add invoice data to a PDF made elsewhere. */
export async function pdfToEInvoice(file: File, inv: Invoice): Promise<ToolResult> {
  const problems = checkInvoice(inv);
  if (problems.length) throw new Error(`Please complete the e-invoice: ${problems.join(" ")}`);
  const { blob, missing } = await embedXml(file, inv);
  return {
    files: [{ name: `${baseName(file.name)}_e-invoice.pdf`, blob }],
    report: missing.length ? `The invoice data was added. Note: this PDF does not embed the font(s) ${missing.join(", ")}, so strict PDF/A-3 checkers may complain.` : undefined,
  };
}

/** An e-invoice can be a bare XML file or a PDF with the XML attached. */
export async function readEInvoice(file: File): Promise<ParsedInvoice> {
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") return parseInvoice(await file.text());
  return withPdfjs(file, async (doc) => {
    const files = [...((await doc.getAttachments()) ?? [])];
    const xml = files.find(([, a]) => /(factur-x|zugferd-invoice|xrechnung)\.xml$/i.test(a.filename)) ?? files.find(([, a]) => /\.xml$/i.test(a.filename));
    if (!xml) throw new Error("This PDF has no e-invoice data attached. It is an ordinary PDF invoice.");
    const content = await doc.getAttachmentContent(xml[0]);
    if (!content) throw new Error("The e-invoice data in this PDF could not be read.");
    return parseInvoice(new TextDecoder().decode(content));
  });
}

export async function xmlToPdf(file: File): Promise<ToolResult> {
  const parsed = await readEInvoice(file);
  const pdf = await htmlToPdf(invoiceHtml(parsed.invoice));
  const note = parsed.adjustment ? `This invoice has document-level discounts or charges of ${money(parsed.adjustment)} that the table does not itemise. Amount stated in the file: ${money(parsed.stated.gross)} ${parsed.invoice.currency}.` : undefined;
  if (!pdf) return { report: 'Your browser\'s print dialog was opened. Choose "Save as PDF" there.' };
  return { files: [{ name: `${invoiceName(parsed.invoice)}.pdf`, blob: pdf }], report: note };
}

export async function validateEInvoice(file: File): Promise<string> {
  const { invoice, format, stated, adjustment } = await readEInvoice(file);
  const problems = checkInvoice(invoice);
  const own = totalsOf(invoice);
  const off = (a: number, b: number) => Math.abs(a - b) > 0.02;
  if (off(stated.net, own.net + adjustment)) problems.push(`Net total is ${money(stated.net)}, but the lines add up to ${money(own.net + adjustment)} (BR-CO-13).`);
  if (!adjustment && off(stated.tax, own.tax)) problems.push(`Tax total is ${money(stated.tax)}, but should be ${money(own.tax)} (BR-CO-14).`);
  if (off(stated.gross, stated.net + stated.tax)) problems.push(`Total is ${money(stated.gross)}, but net plus tax is ${money(stated.net + stated.tax)} (BR-CO-15).`);
  return [
    problems.length ? `✗ ${problems.length} problem${problems.length === 1 ? "" : "s"} found` : "✓ No problems found",
    ...problems.map((p) => `• ${p}`), "",
    `Format: ${format}`, `Invoice: ${invoice.number} of ${invoice.date}`, `Seller: ${invoice.seller.name}`, `Buyer: ${invoice.buyer.name}`,
    `Lines: ${invoice.lines.length}`, `Total: ${money(stated.gross)} ${invoice.currency}`, "",
    "This checks required fields and sums. It does not replace the official EN 16931 / XRechnung validator.",
  ].join("\n");
}
