import type { ToolEntry } from "@/tools/registry";
import { ClientOnly } from "../shared/ClientOnly";
import { NotesApp } from "./index";

export const notesEntry: ToolEntry = {
  metadata: {
    name: "Notes",
    description: "Private rich-text notes with search, pinning and backup. Works offline and saves in your browser.",
    category: "office",
    slug: "notes",
    keywords: ["online notes", "notepad", "note taking app", "private notes", "offline notes"],
  },
  component: () => <ClientOnly><NotesApp /></ClientOnly>,
  content: () => (
    <>
      <h2>Notes that stay with you</h2>
      <p>Write with headings, lists, tables and images. The first line of a note becomes its title. Everything saves in this browser and works offline.</p>
      <ul>
        <li><strong>Search</strong> looks through the text of every note.</li>
        <li><strong>Pin</strong> keeps a note at the top.</li>
        <li><strong>Backup</strong> downloads all notes as one file; <strong>Restore</strong> loads it on another device or browser.</li>
      </ul>
      <p>Clearing browser data deletes your notes, so keep a backup.</p>
    </>
  ),
};
