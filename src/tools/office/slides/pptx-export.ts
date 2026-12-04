import { THEMES, bodyLines, type Deck } from "./model";

/** Builds a .pptx from the deck with pptxgenjs, in the browser. 16:9 wide layout (13.33 x 7.5 in). */
export async function deckToPptx(deck: Deck): Promise<Blob> {
  const PptxGenJS = (await import("pptxgenjs")).default;
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = deck.title;
  const t = THEMES[deck.theme];
  const color = (hex: string) => hex.slice(1);

  for (const s of deck.slides) {
    const slide = pptx.addSlide();
    slide.background = { color: color(t.bg) };
    if (s.notes.trim()) slide.addNotes(s.notes);
    const lines = bodyLines(s.body);
    const centered = s.layout !== "content";

    slide.addText(s.title, {
      x: 0.8, y: centered ? 2.3 : 0.5, w: 11.7, h: centered ? 1.6 : 1.1,
      fontFace: t.font, fontSize: s.layout === "title" ? 44 : 34, bold: true,
      color: color(t.fg), align: centered ? "center" : "left", valign: centered ? "bottom" : "top",
    });
    if (s.layout === "content") {
      slide.addShape(pptx.ShapeType.rect, { x: 0.8, y: 1.6, w: 1.2, h: 0.06, fill: { color: color(t.accent) }, line: { color: color(t.accent) } });
    }
    if (lines.length) {
      slide.addText(
        lines.map((l) => ({ text: l.text, options: { bullet: l.bullet, breakLine: true } })),
        {
          x: 0.8, y: centered ? 4.0 : 1.9, w: 11.7, h: centered ? 1.6 : 5.0,
          fontFace: t.font, fontSize: centered ? 22 : 24, color: color(centered ? t.accent : t.fg),
          align: centered ? "center" : "left", valign: "top", paraSpaceAfter: 8,
        },
      );
    }
  }
  return (await pptx.write({ outputType: "blob" })) as Blob;
}
