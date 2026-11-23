import { Requirement } from './presets';
import { loadPdfjs, renderPageToCanvas, canvasToBlob } from '@/lib/pdfjs';

export interface ImageFile {
  id: string;
  file: File;
  previewUrl: string;
  originalSizeKb: number;
}

export interface ValidationCheck {
  name: string;
  passed: boolean;
  actual: string;
  expected: string;
}

export interface ProcessResult {
  id: string;
  blob?: Blob;
  sizeKb?: number;
  width?: number;
  height?: number;
  format?: string;
  downloadName?: string;
  validation?: {
    valid: boolean;
    checks: ValidationCheck[];
  };
  fallbackUsed?: boolean;
  error?: string;
}

export interface ImageCropData {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Formats this engine can really produce (canvas, or a tiny encoder below). */
export const SUPPORTED_OUTPUT_FORMATS = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/bmp',
  'image/x-icon',
  'application/pdf',
] as const;

const LOSSY = new Set(['image/jpeg', 'image/webp', 'image/avif', 'application/pdf']);
const NO_ALPHA = new Set(['image/jpeg', 'image/bmp', 'application/pdf']);
const ICO_MAX = 256;

const formatLabel = (mime: string) => {
  const sub = mime.split('/')[1] ?? mime;
  return (sub === 'x-icon' ? 'ico' : sub).toUpperCase();
};

export const validateResult = (
  blob: Blob,
  actualW: number,
  actualH: number,
  actualFormat: string,
  req: Requirement
): { valid: boolean; checks: ValidationCheck[] } => {
  const checks: ValidationCheck[] = [];
  const sizeKb = blob.size / 1024;

  checks.push({
    name: 'Format',
    passed: actualFormat === req.format,
    actual: formatLabel(actualFormat),
    expected: formatLabel(req.format),
  });

  if (req.maxKB || req.minKB) {
    const okMax = !req.maxKB || sizeKb <= req.maxKB;
    const okMin = !req.minKB || sizeKb >= req.minKB;
    checks.push({
      name: 'File Size',
      passed: okMax && okMin,
      actual: `${Math.ceil(sizeKb)} KB`,
      expected:
        req.minKB && req.maxKB
          ? `${req.minKB}–${req.maxKB} KB`
          : req.maxKB
            ? `≤ ${req.maxKB} KB`
            : `≥ ${req.minKB} KB`,
    });
  }

  if (req.width && req.height) {
    checks.push({
      name: 'Dimensions',
      passed: actualW === req.width && actualH === req.height,
      actual: `${actualW} × ${actualH}`,
      expected: `${req.width} × ${req.height}`,
    });
  } else if (req.width) {
    checks.push({ name: 'Width', passed: actualW === req.width, actual: `${actualW}px`, expected: `${req.width}px` });
  } else if (req.height) {
    checks.push({ name: 'Height', passed: actualH === req.height, actual: `${actualH}px`, expected: `${req.height}px` });
  }

  if (req.aspectRatio) {
    const actualAspect = actualW / actualH;
    checks.push({
      name: 'Aspect Ratio',
      passed: Math.abs(actualAspect - req.aspectRatio) < 0.02, // pixel rounding tolerance
      actual: actualAspect.toFixed(2),
      expected: req.aspectRatio.toFixed(2),
    });
  }

  return { valid: checks.every((c) => c.passed), checks };
};

type Source = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

const sourceSize = (s: Source) =>
  s instanceof HTMLImageElement ? { w: s.naturalWidth, h: s.naturalHeight } : { w: s.width, h: s.height };

async function decodeSource(imgFile: ImageFile): Promise<Source> {
  const file = imgFile.file;
  const name = file.name.toLowerCase();
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) {
    const pdfjs = await loadPdfjs();
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    try {
      const pdf = await task.promise;
      return await renderPageToCanvas(await pdf.getPage(1), 2); // first page, 2x for crispness
    } finally {
      await task.destroy();
    }
  }
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' }); // EXIF rotation applied
  } catch {
    // e.g. SVG in browsers where createImageBitmap rejects it
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('decode failed'));
      i.src = imgFile.previewUrl;
    });
  }
}

function drawToCanvas(
  src: Source,
  crop: { sx: number; sy: number; sw: number; sh: number },
  w: number,
  h: number,
  req: Requirement
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  // JPEG/BMP/PDF have no alpha: transparent pixels would turn black without a backdrop
  const bg = req.background === 'black' ? '#000000' : req.background === 'white' || NO_ALPHA.has(req.format) ? '#ffffff' : null;
  if (bg && req.background !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
  return canvas;
}

/** 24-bit BMP (canvas cannot encode BMP natively). */
function encodeBmp(canvas: HTMLCanvasElement): Blob {
  const { width: w, height: h } = canvas;
  const px = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const buf = new ArrayBuffer(54 + rowSize * h);
  const v = new DataView(buf);
  v.setUint16(0, 0x4d42, true); // "BM"
  v.setUint32(2, buf.byteLength, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, w, true);
  v.setInt32(22, h, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  v.setUint32(34, rowSize * h, true);
  const out = new Uint8Array(buf);
  for (let y = 0; y < h; y++) {
    const row = 54 + (h - 1 - y) * rowSize; // bottom-up rows
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      out[row + x * 3] = px[i + 2];
      out[row + x * 3 + 1] = px[i + 1];
      out[row + x * 3 + 2] = px[i];
    }
  }
  return new Blob([buf], { type: 'image/bmp' });
}

/** Single-image ICO wrapping a PNG (supported by every modern OS/browser). */
async function encodeIco(canvas: HTMLCanvasElement): Promise<Blob> {
  const png = new Uint8Array(await (await canvasToBlob(canvas, 'image/png')).arrayBuffer());
  const head = new DataView(new ArrayBuffer(22));
  head.setUint16(2, 1, true); // type: icon
  head.setUint16(4, 1, true); // one image
  head.setUint8(6, canvas.width >= 256 ? 0 : canvas.width); // 0 means 256
  head.setUint8(7, canvas.height >= 256 ? 0 : canvas.height);
  head.setUint16(10, 1, true);
  head.setUint16(12, 32, true);
  head.setUint32(14, png.byteLength, true);
  head.setUint32(18, 22, true);
  return new Blob([head.buffer, png], { type: 'image/x-icon' });
}

async function encode(canvas: HTMLCanvasElement, format: string, quality: number): Promise<Blob> {
  if (format === 'image/bmp') return encodeBmp(canvas);
  if (format === 'image/x-icon') return encodeIco(canvas);
  if (format === 'application/pdf') {
    const jsPDF = (await import('jspdf')).default;
    const { width: w, height: h } = canvas;
    const pdf = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait', unit: 'px', format: [w, h] });
    pdf.addImage(canvas.toDataURL('image/jpeg', quality), 'JPEG', 0, 0, w, h);
    return pdf.output('blob');
  }
  const blob = await canvasToBlob(canvas, format, quality);
  // Browsers silently fall back to PNG for formats they cannot encode (e.g. AVIF in most)
  if (blob.type !== format) {
    throw new Error(`Your browser cannot create ${formatLabel(format)} files. Pick JPG, PNG or WEBP instead.`);
  }
  return blob;
}

/** Highest quality whose output fits [minBytes, maxBytes]; falls back to the closest attempt. */
async function searchQuality(
  canvas: HTMLCanvasElement,
  format: string,
  maxBytes: number | undefined,
  minBytes: number | undefined
): Promise<{ blob: Blob; fits: boolean }> {
  const top = await encode(canvas, format, 1);
  if (minBytes && top.size < minBytes) return { blob: top, fits: false }; // cannot grow without upscaling
  if (!maxBytes || top.size <= maxBytes) return { blob: top, fits: true };

  let lo = 0.02;
  let hi = 1;
  let best: Blob | null = null;
  let smallest = top;
  for (let i = 0; i < 7; i++) {
    const q = (lo + hi) / 2;
    const blob = await encode(canvas, format, q);
    if (blob.size < smallest.size) smallest = blob;
    if (blob.size <= maxBytes) {
      best = blob;
      lo = q; // fits: try better quality
    } else {
      hi = q;
    }
  }
  if (best) return { blob: best, fits: !minBytes || best.size >= minBytes };
  const floor = await encode(canvas, format, 0.02);
  const low = floor.size < smallest.size ? floor : smallest;
  return { blob: low, fits: low.size <= maxBytes };
}

const cleanFileName = (name: string) =>
  name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').slice(0, 180) || 'image';

export const processImage = async (
  imgFile: ImageFile,
  req: Requirement,
  manualCrop?: ImageCropData
): Promise<ProcessResult> => {
  let src: Source;
  try {
    src = await decodeSource(imgFile);
  } catch {
    return { id: imgFile.id, error: 'Failed to read this file. It may be corrupt or an unsupported format.' };
  }

  try {
    const { w: imgW, h: imgH } = sourceSize(src);
    let sx = 0, sy = 0, sw = imgW, sh = imgH;

    if (manualCrop && manualCrop.width > 0 && manualCrop.height > 0) {
      sx = manualCrop.x;
      sy = manualCrop.y;
      sw = manualCrop.width;
      sh = manualCrop.height;
    } else if (req.width && req.height) {
      // Auto center-crop to the target aspect ratio (no stretching)
      const targetAspect = req.width / req.height;
      if (imgW / imgH > targetAspect) {
        sw = imgH * targetAspect;
        sx = (imgW - sw) / 2;
      } else {
        sh = imgW / targetAspect;
        sy = (imgH - sh) / 2;
      }
    }
    const crop = { sx, sy, sw, sh };

    let dW = req.width ?? Math.round(sw);
    let dH = req.height ?? Math.round(sh);
    if (!req.width && req.height) dW = Math.round(req.height * (sw / sh));
    else if (req.width && !req.height) dH = Math.round(req.width / (sw / sh));
    if (req.format === 'image/x-icon' && Math.max(dW, dH) > ICO_MAX) {
      const s = ICO_MAX / Math.max(dW, dH);
      dW = Math.max(1, Math.round(dW * s));
      dH = Math.max(1, Math.round(dH * s));
    }

    const maxBytes = req.maxKB ? req.maxKB * 1024 : undefined;
    const minBytes = req.minKB ? req.minKB * 1024 : undefined;
    const fixedDims = Boolean(req.width || req.height); // the portal demands these pixels; never shrink them
    const lossy = LOSSY.has(req.format);

    const attemptAt = async (canvas: HTMLCanvasElement) => {
      if (lossy) return searchQuality(canvas, req.format, maxBytes, minBytes);
      const blob = await encode(canvas, req.format, 1);
      return { blob, fits: (!maxBytes || blob.size <= maxBytes) && (!minBytes || blob.size >= minBytes) };
    };

    let w = dW;
    let h = dH;
    let canvas = drawToCanvas(src, crop, w, h, req);
    let blob: Blob;
    let fallbackUsed = false;

    if (maxBytes || minBytes) {
      let attempt = await attemptAt(canvas);
      // Still too big: shrink pixels (only when the size isn't fixed by the requirement)
      for (let i = 0; i < 8 && !attempt.fits && maxBytes && attempt.blob.size > maxBytes && !fixedDims; i++) {
        const factor = Math.min(0.9, Math.max(0.5, Math.sqrt(maxBytes / attempt.blob.size) * 0.95));
        w = Math.max(1, Math.floor(w * factor));
        h = Math.max(1, Math.floor(h * factor));
        if (w < 16 || h < 16) break;
        fallbackUsed = true;
        canvas = drawToCanvas(src, crop, w, h, req); // redraw from the source to stay sharp
        attempt = await attemptAt(canvas);
      }
      blob = attempt.blob;
    } else {
      blob = await encode(canvas, req.format, 0.92);
    }

    const ext = req.format === 'application/pdf' ? 'pdf' : req.format === 'image/x-icon' ? 'ico' : req.format.split('/')[1];
    const nameNoExt = imgFile.file.name.replace(/\.[^/.]+$/, '');
    const newName = cleanFileName(
      req.filenamePattern
        ? req.filenamePattern
            .replace(/{name}/g, nameNoExt)
            .replace(/{original}/g, imgFile.file.name)
            .replace(/{width}/g, String(w))
            .replace(/{height}/g, String(h))
            .replace(/{format}/g, ext)
        : `ready_${nameNoExt}.${ext}`
    );

    // jsPDF/BMP/ICO blobs are built by us; canvas blobs report what the browser really encoded
    const actualFormat = blob.type || req.format;

    return {
      id: imgFile.id,
      blob,
      sizeKb: Math.round(blob.size / 1024),
      width: w,
      height: h,
      format: req.format,
      downloadName: newName,
      validation: validateResult(blob, w, h, actualFormat, req),
      fallbackUsed,
    };
  } catch (e) {
    return { id: imgFile.id, error: e instanceof Error ? e.message : 'Processing failed.' };
  } finally {
    if (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap) src.close();
  }
};
