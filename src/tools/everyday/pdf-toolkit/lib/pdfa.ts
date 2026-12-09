import { PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFString, decodePDFRawStream } from "pdf-lib";
import { canvasToBlob, renderPageToCanvas } from "@/lib/pdfjs";
import { baseName, loadPdf, pdfBlob, type OutputFile } from "../engine";
import { withPdfjs } from "./extract";
import { esc } from "./odf";

/** Minimal sRGB colour profile (ICC v2, matrix + gamma 2.2), which PDF/A needs embedded. */
export function srgbProfile(): Uint8Array {
  const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
  const u32 = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const fixed = (v: number) => u32(Math.round(v * 65536) >>> 0);
  const pad = (b: number[]) => [...b, ...Array((4 - (b.length % 4)) % 4).fill(0)];
  const name = "sRGB";
  const xyz = (x: number, y: number, z: number) => [...ascii("XYZ "), ...u32(0), ...fixed(x), ...fixed(y), ...fixed(z)];
  const curve = [...ascii("curv"), ...u32(0), ...u32(1), 0x02, 0x33]; // gamma 2.2 as u8Fixed8
  const tags: [string, number[]][] = [
    ["desc", [...ascii("desc"), ...u32(0), ...u32(name.length + 1), ...ascii(name), 0, ...Array(78).fill(0)]],
    ["cprt", [...ascii("text"), ...u32(0), ...ascii("Public Domain"), 0]],
    ["wtpt", xyz(0.9642, 1, 0.8249)],
    ["rXYZ", xyz(0.4361, 0.2225, 0.0139)],
    ["gXYZ", xyz(0.3851, 0.7169, 0.0971)],
    ["bXYZ", xyz(0.1431, 0.0606, 0.7141)],
    ["rTRC", curve],
    ["gTRC", curve],
    ["bTRC", curve],
  ];
  const table: number[] = [...u32(tags.length)];
  const data: number[] = [];
  const start = 128 + 4 + tags.length * 12;
  for (const [sig, body] of tags) {
    table.push(...ascii(sig), ...u32(start + data.length), ...u32(body.length));
    data.push(...pad(body));
  }
  const header = [
    ...u32(start + data.length), ...u32(0), ...u32(0x02100000), ...ascii("mntrRGB XYZ "),
    0x07, 0xe8, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, ...ascii("acsp"), ...Array(28).fill(0),
    ...fixed(0.9642), ...fixed(1), ...fixed(0.8249), ...Array(48).fill(0),
  ];
  return new Uint8Array([...header, ...table, ...data]);
}

const FACTURX_XMP = `<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>factur-x.xml</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#"><pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource"><pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix><pdfaSchema:property><rdf:Seq>${[
  ["DocumentFileName", "The name of the embedded XML document"], ["DocumentType", "The type of the hybrid document"],
  ["Version", "The version of the standard"], ["ConformanceLevel", "The conformance level of the embedded XML document"],
].map(([n, d]) => `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${n}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${d}</pdfaProperty:description></rdf:li>`).join("")}</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>`;

/** Add everything PDF/A asks for at document level. The page content itself must already qualify. */
export function markAsPdfA(doc: PDFDocument, part: 2 | 3, facturX = false) {
  const ctx = doc.context;
  const now = new Date(Math.floor(Date.now() / 1000) * 1000);
  const iso = now.toISOString().replace(".000", "");
  const title = doc.getTitle() || "Document";
  const producer = "ToolVerse";
  doc.setTitle(title);
  doc.setProducer(producer);
  doc.setCreator(producer);
  doc.setCreationDate(now);
  doc.setModificationDate(now);
  const author = doc.getAuthor();
  const xmp = `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>${part}</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${esc(title)}</rdf:li></rdf:Alt></dc:title>${author ? `<dc:creator><rdf:Seq><rdf:li>${esc(author)}</rdf:li></rdf:Seq></dc:creator>` : ""}</rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><xmp:CreatorTool>${producer}</xmp:CreatorTool><xmp:CreateDate>${iso}</xmp:CreateDate><xmp:ModifyDate>${iso}</xmp:ModifyDate><pdf:Producer>${producer}</pdf:Producer></rdf:Description>
${facturX ? FACTURX_XMP : ""}
</rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
  const meta = ctx.stream(new TextEncoder().encode(xmp), { Type: "Metadata", Subtype: "XML" }); // must stay uncompressed
  doc.catalog.set(PDFName.of("Metadata"), ctx.register(meta));
  const profile = ctx.register(ctx.flateStream(srgbProfile(), { N: 3 }));
  doc.catalog.set(PDFName.of("OutputIntents"), ctx.obj([{
    Type: "OutputIntent", S: "GTS_PDFA1", OutputConditionIdentifier: PDFString.of("sRGB"), Info: PDFString.of("sRGB"), DestOutputProfile: profile,
  }]));
  const id = PDFHexString.of(Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""));
  ctx.trailerInfo.ID = ctx.obj([id, id]);
}

async function rasterPages(file: File, dpi: number, progress: (s: string) => void): Promise<PDFDocument> {
  const out = await PDFDocument.create();
  await withPdfjs(file, async (src) => {
    for (let n = 1; n <= src.numPages; n++) {
      progress(`Converting page ${n} of ${src.numPages}`);
      const page = await src.getPage(n);
      const { width, height } = page.getViewport({ scale: 1 });
      const canvas = await renderPageToCanvas(page, dpi / 72);
      const jpg = await out.embedJpg(await (await canvasToBlob(canvas, "image/jpeg", 0.9)).arrayBuffer());
      canvas.width = canvas.height = 0;
      page.cleanup();
      out.addPage([width, height]).drawImage(jpg, { x: 0, y: 0, width, height });
    }
  });
  return out;
}

export async function rasterizePdf(file: File, dpi: number, progress: (s: string) => void): Promise<OutputFile> {
  const out = await rasterPages(file, dpi, progress);
  return { name: `${baseName(file.name)}_raster.pdf`, blob: pdfBlob(await out.save({ useObjectStreams: true })) };
}

/**
 * Archive copy: each page becomes a picture, which removes everything PDF/A forbids
 * (missing fonts, transparency problems, scripts, external links).
 */
export async function toPdfA(file: File, dpi: number, progress: (s: string) => void): Promise<OutputFile> {
  const out = await rasterPages(file, dpi, progress);
  out.setTitle(baseName(file.name));
  markAsPdfA(out, 2);
  return { name: `${baseName(file.name)}_pdfa.pdf`, blob: pdfBlob(await out.save({ useObjectStreams: true })) };
}

export async function readXmp(doc: PDFDocument): Promise<string> {
  const meta = doc.catalog.lookup(PDFName.of("Metadata"));
  return meta instanceof PDFRawStream ? new TextDecoder().decode(decodePDFRawStream(meta).decode()) : "";
}

const FONT_FILES = ["FontFile", "FontFile2", "FontFile3"];

/** Names of fonts that are used but not stored in the file. */
export function missingFonts(doc: PDFDocument): string[] {
  const names = new Set<string>();
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || obj.get(PDFName.of("Type")) !== PDFName.of("Font")) continue;
    const subtype = obj.get(PDFName.of("Subtype"))?.toString();
    if (subtype === "/Type0" || subtype === "/Type3") continue; // checked through their descendant font / drawn inline
    const descriptor = obj.lookup(PDFName.of("FontDescriptor"));
    const embedded = descriptor instanceof PDFDict && FONT_FILES.some((k) => descriptor.has(PDFName.of(k)));
    if (!embedded) names.add(obj.get(PDFName.of("BaseFont"))?.toString().slice(1) ?? "unnamed font");
  }
  return [...names];
}

export async function checkPdfA(file: File): Promise<string> {
  const raw = new TextDecoder("latin1").decode(await file.slice(0, 1024).arrayBuffer());
  const problems: string[] = [];
  let doc: PDFDocument;
  try {
    doc = await loadPdf(file);
  } catch (e) {
    if (/encrypt/i.test(String(e))) return "✗ Not PDF/A: the file is encrypted, which PDF/A does not allow.";
    throw e;
  }
  const xmp = await readXmp(doc);
  const value = (tag: string) => new RegExp(`pdfaid:${tag}(?:>|=["'])\\s*([0-9A-Za-z]+)`).exec(xmp)?.[1];
  const part = value("part");
  const level = value("conformance") ?? "";
  if (!part) problems.push("The file does not declare itself as PDF/A.");
  if (!doc.catalog.has(PDFName.of("OutputIntents"))) problems.push("No colour profile (output intent) is embedded.");
  if (!doc.context.trailerInfo.ID) problems.push("The file has no document ID.");
  const missing = missingFonts(doc);
  if (missing.length) problems.push(`Fonts not embedded: ${missing.join(", ")}.`);
  const forbidden = new Set<string>();
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict)) continue;
    const action = obj.get(PDFName.of("S"))?.toString();
    if (action && ["/JavaScript", "/Launch", "/Sound", "/Movie"].includes(action)) forbidden.add(action.slice(1));
  }
  if (forbidden.size) problems.push(`Forbidden actions found: ${[...forbidden].join(", ")}.`);
  if (part === "1" && !/%PDF-1\.[0-4]/.test(raw)) problems.push("PDF/A-1 must use PDF version 1.4.");
  const claim = part ? `Declared level: PDF/A-${part}${level.toLowerCase()}` : "Declared level: none";
  const verdict = problems.length ? `✗ Not a valid PDF/A file\n\n${problems.map((p) => `• ${p}`).join("\n")}` : "✓ No problems found in this quick check";
  return `${claim}\n${verdict}\n\nThis checks the most common rules, not the full ISO 19005 standard. For a formal validation use veraPDF.`;
}
