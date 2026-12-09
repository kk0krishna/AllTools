import { canvasToBlob, renderPageToCanvas } from "@/lib/pdfjs";
import { baseName, type OutputFile } from "../engine";
import { extractContent, withPdfjs } from "./extract";
import { toBrowserImages } from "./images";
import { esc } from "./odf";

/** The page as a picture, with the text laid over it invisibly so it can be searched and copied. */
async function pageSvg(file: File, index: number, canvas: HTMLCanvasElement): Promise<Blob> {
  const [page] = await extractContent(file, { images: false, indices: [index] });
  const text = page.pieces.filter((p) => p.text.trim()).map((p) =>
    `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" font-size="${p.size.toFixed(1)}" textLength="${Math.max(1, p.width).toFixed(1)}" lengthAdjust="spacingAndGlyphs">${esc(p.text)}</text>`).join("\n");
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${page.width} ${page.height}" width="${page.width}pt" height="${page.height}pt">
<image href="${canvas.toDataURL("image/png")}" width="${page.width}" height="${page.height}"/>
<g fill="transparent" font-family="sans-serif" xml:space="preserve">${text}</g></svg>`], { type: "image/svg+xml" });
}

async function tiff(canvas: HTMLCanvasElement): Promise<Blob> {
  const { default: UTIF } = await import("utif2");
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  return new Blob([UTIF.encodeImage(new Uint8Array(data.buffer), canvas.width, canvas.height)], { type: "image/tiff" });
}

export function pdfToPictures(file: File, format: "tiff" | "svg", dpi: number, indices: number[] | undefined, onPage: (done: number, total: number) => void): Promise<OutputFile[]> {
  return withPdfjs(file, async (doc) => {
    const pages = indices ?? Array.from({ length: doc.numPages }, (_, i) => i);
    const digits = String(doc.numPages).length;
    const out: OutputFile[] = [];
    for (const [k, i] of pages.entries()) {
      const canvas = await renderPageToCanvas(await doc.getPage(i + 1), dpi / 72);
      out.push({ name: `${baseName(file.name)}_page_${String(i + 1).padStart(digits, "0")}.${format}`, blob: format === "svg" ? await pageSvg(file, i, canvas) : await tiff(canvas) });
      canvas.width = canvas.height = 0;
      onPage(k + 1, pages.length);
    }
    return out;
  });
}

export async function convertImages(files: File[], format: "jpeg" | "png", progress: (s: string) => void): Promise<OutputFile[]> {
  const out: OutputFile[] = [];
  for (const [i, file] of files.entries()) {
    progress(`Converting ${i + 1} of ${files.length}`);
    let images: File[];
    try {
      images = await toBrowserImages(file);
    } catch {
      throw new Error(`${file.name}: this picture could not be read.`);
    }
    for (const [n, img] of images.entries()) {
      const bmp = await createImageBitmap(img, { imageOrientation: "from-image" });
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext("2d")!;
      if (format === "jpeg") {
        ctx.fillStyle = "#fff"; // JPEG has no transparency
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(bmp, 0, 0);
      bmp.close();
      const suffix = images.length > 1 ? `_${n + 1}` : "";
      out.push({ name: `${baseName(file.name)}${suffix}.${format === "jpeg" ? "jpg" : "png"}`, blob: await canvasToBlob(canvas, `image/${format}`, 0.92) });
    }
  }
  return out;
}
