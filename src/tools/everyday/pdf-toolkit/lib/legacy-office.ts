/** Text from the old binary Office formats (.doc, .ppt). Formatting and pictures are not recoverable here. */

async function openContainer(buffer: ArrayBuffer) {
  const { CFB } = await import("@e965/xlsx");
  const file = CFB.read(new Uint8Array(buffer), { type: "array" });
  return (name: string): DataView | null => {
    const entry = CFB.find(file, name);
    if (!entry?.content?.length) return null;
    const bytes = Uint8Array.from(entry.content as ArrayLike<number>);
    return new DataView(bytes.buffer);
  };
}

const utf16 = new TextDecoder("utf-16le");
const ansi = new TextDecoder("windows-1252");
const slice = (v: DataView, at: number, length: number) => new Uint8Array(v.buffer, at, length);

/** Word 97-2003: the "piece table" lists where each stretch of text is stored. */
export function docText(word: DataView, table: (name: string) => DataView | null): string {
  if (word.getUint16(0, true) !== 0xa5ec) throw new Error("This is not a Word 97-2003 document.");
  const flags = word.getUint16(0x0a, true);
  if (flags & 0x0100) throw new Error("This document is password-protected. Remove the password in Word first.");
  const tbl = table(flags & 0x0200 ? "1Table" : "0Table");
  if (!tbl) throw new Error("This document is damaged.");
  const bodyLength = word.getInt32(0x4c, true); // main text only, without footnotes and headers
  let at = word.getUint32(0x01a2, true);
  const end = at + word.getUint32(0x01a6, true);
  while (at < end && tbl.getUint8(at) === 1) at += 3 + tbl.getUint16(at + 1, true);
  if (tbl.getUint8(at) !== 2) throw new Error("This document is damaged.");
  const size = tbl.getUint32(at + 1, true);
  const base = at + 5;
  const pieces = (size - 4) / 12;
  let text = "";
  for (let i = 0; i < pieces; i++) {
    const chars = tbl.getUint32(base + (i + 1) * 4, true) - tbl.getUint32(base + i * 4, true);
    const fc = tbl.getUint32(base + (pieces + 1) * 4 + i * 8 + 2, true);
    text += fc & 0x40000000
      ? ansi.decode(slice(word, (fc & 0x3fffffff) / 2, chars))
      : utf16.decode(slice(word, fc, chars * 2));
  }
  return text.slice(0, bodyLength)
    .replace(/\u0013[^\u0014\u0015]*\u0014?/g, "") // field codes such as HYPERLINK; keep their visible result
    .replace(/\r\u0007|\u0007/g, "\t")
    .replace(/[\r\u000b\u000c]/g, "\n")
     
    .replace(/[\u0000-\u0008\u000e-\u001f]/g, "");
}

/** PowerPoint 97-2003: walk the record tree; every slide container becomes one block of text. */
export function pptText(doc: DataView): string[] {
  const SLIDE = 0x03ee;
  const OUTLINE = 0x0ff0;
  const PERSIST = 0x03f3;
  const outline: string[][] = [];
  const own: string[][] = [];
  const walk = (at: number, end: number, target: string[] | null) => {
    while (at + 8 <= end) {
      const version = doc.getUint16(at, true);
      const type = doc.getUint16(at + 2, true);
      const next = Math.min(end, at + 8 + doc.getUint32(at + 4, true));
      if (type === SLIDE) {
        const texts: string[] = [];
        own.push(texts);
        walk(at + 8, next, texts);
      } else if (type === OUTLINE) {
        // instance 0 = slides, 1 = master, 2 = notes
        if (version >> 4 === 0) walkOutline(at + 8, next);
      } else if ((version & 0x0f) === 0x0f) walk(at + 8, next, target);
      else if (target) addText(type, at + 8, next, target);
      at = next;
    }
  };
  const addText = (type: number, from: number, to: number, target: string[]) => {
    if (type === 0x0fa0) target.push(utf16.decode(slice(doc, from, to - from)));
    else if (type === 0x0fa8) target.push(ansi.decode(slice(doc, from, to - from)));
  };
  const walkOutline = (at: number, end: number) => {
    while (at + 8 <= end) {
      const type = doc.getUint16(at + 2, true);
      const next = Math.min(end, at + 8 + doc.getUint32(at + 4, true));
      if (type === PERSIST) outline.push([]);
      else if (outline.length) addText(type, at + 8, next, outline[outline.length - 1]);
      at = next;
    }
  };
  walk(0, doc.byteLength, null);
  const count = Math.max(outline.length, own.length);
  return Array.from({ length: count }, (_, i) => [...new Set([...(outline[i] ?? []), ...(own[i] ?? [])])].join("\n").replace(/[\r\u000b]/g, "\n"));
}

export async function readDoc(file: File): Promise<string> {
  const stream = await openContainer(await file.arrayBuffer());
  const word = stream("WordDocument");
  if (!word) throw new Error("This is not a Word 97-2003 document.");
  return docText(word, stream);
}

export async function readPpt(file: File): Promise<string[]> {
  const doc = (await openContainer(await file.arrayBuffer()))("PowerPoint Document");
  if (!doc) throw new Error("This is not a PowerPoint 97-2003 presentation.");
  const slides = pptText(doc);
  if (!slides.some((s) => s.trim())) throw new Error("No text found in this presentation.");
  return slides;
}
