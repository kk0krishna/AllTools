import type { ToolEntry } from "@/tools/registry";
import { ClientOnly } from "../shared/ClientOnly";
import { DocsEditor } from "./index";

export const docsEditorEntry: ToolEntry = {
  metadata: {
    name: "Docs – Word Processor",
    description: "Write and format documents in your browser, open .docx files and export to Word, HTML or PDF. Free, private, no sign-up.",
    category: "office",
    slug: "docs",
    keywords: ["online word processor", "free word alternative", "docx editor", "open docx online", "export to word", "rich text editor", "document editor"],
  },
  component: () => <ClientOnly><DocsEditor /></ClientOnly>,
  content: () => (
    <>
      <h2>A word processor that stays on your device</h2>
      <p>Docs is a free document editor in the browser. Your writing is saved in this browser as you type and is never uploaded.</p>
      <h3>What you can do</h3>
      <ul>
        <li><strong>Format:</strong> headings, bold, italic, underline, colour, highlight, alignment, lists, quotes, code, links, tables and images.</li>
        <li><strong>Open:</strong> Microsoft Word <code>.docx</code>, HTML or plain text files.</li>
        <li><strong>Export:</strong> <code>.docx</code> for Word, Google Docs or LibreOffice; <code>.html</code>; or PDF through the print dialog.</li>
      </ul>
      <h3>Good to know</h3>
      <ul>
        <li>Opening a .docx keeps text, headings, lists, tables and images; page layout, headers, footers and tracked changes are not imported.</li>
        <li>Clearing your browser data deletes the saved draft. Export a copy of anything important.</li>
      </ul>
      <p>Built on the open-source <a href="https://github.com/ueberdosis/tiptap">TipTap</a>, <a href="https://github.com/dolanmiu/docx">docx</a> and <a href="https://github.com/mwilliamson/mammoth.js">mammoth.js</a> libraries.</p>
    </>
  ),
};
