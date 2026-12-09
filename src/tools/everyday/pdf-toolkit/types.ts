import type { ComponentType } from "react";
import type { LucideIcon } from "lucide-react";
import type { OutputFile } from "./engine";

/** Typed access to the values of a tool's option form. */
export interface Opts {
  str(key: string): string;
  num(key: string): number;
  bool(key: string): boolean;
  file(key: string): File | null;
}

export type FieldValue = string | number | boolean | File | null;

export interface Field {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "range" | "select" | "checkbox" | "password" | "color" | "file" | "pages";
  value?: FieldValue;
  options?: [value: string, label: string][];
  min?: number;
  max?: number;
  step?: number;
  accept?: string;
  placeholder?: string;
  hint?: string;
  wide?: boolean;
  required?: boolean;
  show?: (o: Opts) => boolean;
  /** "pages" only: what a click on a page does. "order" keeps the click order, "cut" cuts after the page. */
  pick?: "some" | "order" | "remove" | "cut";
  /** "pages" only: degrees the chosen pages will be turned, shown on the thumbnails. */
  turn?: (o: Opts) => number;
}

/** Files to download, a text report to read, or both. */
export interface ToolResult {
  files?: OutputFile[];
  report?: string;
  /** Short remarks shown next to the files. */
  notes?: string[];
}

export type ToolGroup =
  | "Create" | "Edit" | "Organize" | "Optimize & repair" | "Security" | "View & check"
  | "Convert to PDF" | "Convert from PDF" | "Convert images" | "Invoices";

export interface ToolDef {
  id: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  group: ToolGroup;
  /** Extra words the search box should match. */
  keywords?: string;
  /** Value for the file input's `accept`; also used to filter dropped files. Omit when the tool takes no file. */
  accept?: string;
  multi?: boolean;
  minFiles?: number;
  /** Skip the page count on add: the tool must accept locked or damaged PDFs. */
  raw?: boolean;
  fields?: Field[];
  /** Prefill options from the first chosen file. */
  prefill?: (file: File) => Promise<Record<string, FieldValue>>;
  /** Same job in another tool that shows more detail. */
  detail?: { id: string; label: string };
  run?: (files: File[], o: Opts, progress: (s: string) => void) => Promise<ToolResult>;
  /** Interactive tools bring their own UI instead of fields + run. */
  view?: ComponentType;
  /** Job already done by another ToolVerse tool. */
  href?: string;
}

export const PDF = "application/pdf,.pdf";
export const IMAGES = "image/*,.heic,.heif,.tif,.tiff,.svg";
