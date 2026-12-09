import type JSZipType from "jszip";
import type { PageContent, PageImage } from "./extract";
import { bodySize, toBlocks, type Block } from "./layout";
import type { PagePart } from "./writers";

export const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
     
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, ""); // not allowed in XML

/** ODF and EPUB want the media type first and uncompressed. */
export async function typedZip(mimeType: string, fill: (z: JSZipType) => void): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const z = new JSZip();
  z.file("mimetype", mimeType, { compression: "STORE" });
  fill(z);
  return z.generateAsync({ type: "blob", mimeType, compression: "DEFLATE" });
}

const NS =
  'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:presentation="urn:oasis:names:tc:opendocument:xmlns:presentation:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.3"';
const XML = '<?xml version="1.0" encoding="UTF-8"?>';
const pt = (v: number) => `${v.toFixed(1)}pt`;

class OdfBuilder {
  readonly images: { name: string; png: Uint8Array }[] = [];
  private readonly styles = new Map<string, string>();

  private style(size: number, bold: boolean, italic: boolean) {
    const props = `fo:font-size="${Math.round(size * 2) / 2}pt"${bold ? ' fo:font-weight="bold"' : ""}${italic ? ' fo:font-style="italic"' : ""}`;
    if (!this.styles.has(props)) this.styles.set(props, `T${this.styles.size + 1}`);
    return this.styles.get(props)!;
  }

  spans(b: Block): string {
    const prefix = b.bullet ? "• " : "";
    return prefix + b.runs.map((r) => {
      const text = esc(r.text).replace(/\t/g, "<text:tab/>").replace(/ {2,}/g, (m) => ` <text:s text:c="${m.length - 1}"/>`);
      return `<text:span text:style-name="${this.style(b.size, r.bold, r.italic)}">${text}</text:span>`;
    }).join("");
  }

  picture(img: PageImage, anchor: string): string {
    const name = `Pictures/${this.images.length + 1}.png`;
    this.images.push({ name, png: img.png });
    return `<draw:frame ${anchor} svg:width="${pt(img.width)}" svg:height="${pt(img.height)}"><draw:image xlink:href="${name}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>`;
  }

  textStyles(): string {
    return [...this.styles].map(([props, name]) => `<style:style style:name="${name}" style:family="text"><style:text-properties ${props}/></style:style>`).join("");
  }
}

function build(kind: "text" | "presentation", b: OdfBuilder, inner: string, extraStyles: string, width: number, height: number): Promise<Blob> {
  const mime = `application/vnd.oasis.opendocument.${kind}`;
  const master = kind === "text" ? "Standard" : "Default";
  const entry = (path: string, type: string) => `<manifest:file-entry manifest:full-path="${path}" manifest:media-type="${type}"/>`;
  return typedZip(mime, (z) => {
    z.file("content.xml", `${XML}<office:document-content ${NS}><office:automatic-styles>${b.textStyles()}${extraStyles}</office:automatic-styles><office:body><office:${kind}>${inner}</office:${kind}></office:body></office:document-content>`);
    z.file("styles.xml", `${XML}<office:document-styles ${NS}><office:automatic-styles><style:page-layout style:name="L1"><style:page-layout-properties fo:page-width="${pt(width)}" fo:page-height="${pt(height)}" style:print-orientation="${width > height ? "landscape" : "portrait"}" fo:margin="${kind === "text" ? "50pt" : "0pt"}"/></style:page-layout></office:automatic-styles><office:master-styles><style:master-page style:name="${master}" style:page-layout-name="L1"/></office:master-styles></office:document-styles>`);
    b.images.forEach((m) => z.file(m.name, m.png));
    z.file("META-INF/manifest.xml", `${XML}<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3">${entry("/", mime)}${entry("content.xml", "text/xml")}${entry("styles.xml", "text/xml")}${b.images.map((m) => entry(m.name, "image/png")).join("")}</manifest:manifest>`);
  });
}

export function buildOdt(pages: { page: PageContent; parts: PagePart[] }[]): Promise<Blob> {
  const b = new OdfBuilder();
  const inner = pages.map(({ parts }, i) => parts.map(({ block, image, table }, k) => {
    const style = i > 0 && k === 0 ? ' text:style-name="Break"' : "";
    if (image) return `<text:p${style}>${b.picture(image, 'text:anchor-type="as-char"')}</text:p>`;
    if (table) {
      const rows = table.map((r) => `<table:table-row>${r.map((c) => `<table:table-cell office:value-type="string"><text:p>${esc(c)}</text:p></table:table-cell>`).join("")}</table:table-row>`).join("");
      return `<table:table table:name="T${i}_${k}"><table:table-column table:number-columns-repeated="${table[0].length}"/>${rows}</table:table>`;
    }
    if (!block) return "";
    return block.level ? `<text:h${style} text:outline-level="${block.level}">${b.spans(block)}</text:h>` : `<text:p${style}>${b.spans(block)}</text:p>`;
  }).join("")).join("");
  const { width, height } = pages[0].page;
  return build("text", b, inner, '<style:style style:name="Break" style:family="paragraph"><style:paragraph-properties fo:break-before="page"/></style:style>', width, height);
}

export function buildOdp(pages: PageContent[]): Promise<Blob> {
  const b = new OdfBuilder();
  const body = bodySize(pages.map((p) => p.pieces));
  const inner = pages.map((page, i) => {
    const pictures = page.images.map((img) => b.picture(img, `svg:x="${pt(img.x)}" svg:y="${pt(img.y)}"`)).join("");
    const boxes = toBlocks(page.pieces, body).map((t) =>
      `<draw:frame draw:style-name="Box" svg:x="${pt(t.x)}" svg:y="${pt(t.y)}" svg:width="${pt(t.width + t.size * 2)}" svg:height="${pt(t.lines * t.size * 1.3)}"><draw:text-box><text:p>${b.spans(t)}</text:p></draw:text-box></draw:frame>`
    ).join("");
    return `<draw:page draw:name="page${i + 1}" draw:master-page-name="Default">${pictures}${boxes}</draw:page>`;
  }).join("");
  return build("presentation", b, inner, '<style:style style:name="Box" style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="none" fo:padding="0pt"/></style:style>', pages[0].width, pages[0].height);
}
