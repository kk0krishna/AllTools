import type { ToolEntry } from "@/tools/registry";
import { ClientOnly } from "../shared/ClientOnly";
import { SlidesEditor } from "./index";

export const slidesEntry: ToolEntry = {
  metadata: {
    name: "Slides – Presentation Maker",
    description: "Build a clean slide deck with themes and speaker notes, present full screen, and export to PowerPoint (.pptx).",
    category: "office",
    slug: "slides",
    keywords: ["presentation maker", "free powerpoint alternative", "pptx export", "slide deck", "online slides"],
  },
  component: () => <ClientOnly><SlidesEditor /></ClientOnly>,
  content: () => (
    <>
      <h2>Make a deck in minutes</h2>
      <p>Pick a layout per slide, type a title and text, and choose a theme. Start a line with <code>- </code> to make a bullet. The deck is saved in this browser.</p>
      <h3>Presenting</h3>
      <p>Press <strong>Present</strong> for full screen. Use the arrow keys, space or a click to move on, and <kbd>Esc</kbd> to stop.</p>
      <h3>Export</h3>
      <p><strong>.pptx</strong> opens in PowerPoint, Keynote, Google Slides and LibreOffice Impress, with your speaker notes. Text stays editable there.</p>
      <p>Export uses the open-source <a href="https://github.com/gitbrent/PptxGenJS">PptxGenJS</a> library.</p>
    </>
  ),
};
