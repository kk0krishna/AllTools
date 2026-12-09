import { canvasToBlob } from "@/lib/pdfjs";

const ext = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

async function fromCanvas(width: number, height: number, name: string, draw: (ctx: CanvasRenderingContext2D) => void): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  return new File([await canvasToBlob(canvas, "image/png")], name, { type: "image/png" });
}

async function svgToPng(file: File): Promise<File> {
  const url = URL.createObjectURL(new Blob([await file.arrayBuffer()], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // SVGs without a size report 0; print at 2000 px on the long side so lines stay sharp
    const w = img.naturalWidth || 1000;
    const h = img.naturalHeight || 1000;
    const s = 2000 / Math.max(w, h);
    return await fromCanvas(Math.round(w * s), Math.round(h * s), file.name, (ctx) => ctx.drawImage(img, 0, 0, w * s, h * s));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function tiffToPngs(file: File): Promise<File[]> {
  const { default: UTIF } = await import("utif2");
  const buffer = await file.arrayBuffer();
  const out: File[] = [];
  for (const ifd of UTIF.decode(buffer)) {
    UTIF.decodeImage(buffer, ifd);
    if (!ifd.width || !ifd.height) continue; // thumbnails/metadata-only directories
    const rgba = new Uint8ClampedArray(UTIF.toRGBA8(ifd));
    out.push(await fromCanvas(ifd.width, ifd.height, file.name, (ctx) => ctx.putImageData(new ImageData(rgba, ifd.width, ifd.height), 0, 0)));
  }
  if (out.length === 0) throw new Error("No picture found in this TIFF.");
  return out;
}

/** Turn formats the browser cannot decode itself (HEIC, TIFF, SVG) into PNG/JPEG. One TIFF can hold several pages. */
export async function toBrowserImages(file: File): Promise<File[]> {
  const e = ext(file.name);
  if (e === "svg" || file.type === "image/svg+xml") return [await svgToPng(file)];
  if (e === "tif" || e === "tiff" || file.type === "image/tiff") return tiffToPngs(file);
  if (e === "heic" || e === "heif" || /hei[cf]/.test(file.type)) {
    const { default: heic2any } = await import("heic2any");
    const jpg = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
    return (Array.isArray(jpg) ? jpg : [jpg]).map((b) => new File([b], file.name, { type: "image/jpeg" }));
  }
  return [file];
}

/** Any image File → bitmap, with phone-photo rotation applied. */
export async function toBitmap(file: File): Promise<ImageBitmap> {
  const [img] = await toBrowserImages(file);
  return createImageBitmap(img, { imageOrientation: "from-image" });
}
