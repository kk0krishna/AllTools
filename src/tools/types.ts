import type { ComponentType } from "react";

export interface ToolMetadata {
  name: string;
  description: string;
  /** Category id, one of `CATEGORY_IDS` in `src/config/categories.ts`. */
  category: string;
  /** Other subjects whose page also lists the tool. The address stays under `category`. */
  alsoIn?: readonly string[];
  slug: string;
  keywords: string[];
  /** Hide the standard title block when the tool renders its own hero. */
  hideHeader?: boolean;
  /** Set when the tool now lives on another site; listings link out instead. */
  externalUrl?: string;
  /** Clinical calculators only: the file in `clinical/defs/` that holds it. They share the site's icon. */
  clinicalFile?: string;
}

export interface ToolComponentProps {
  metadata: ToolMetadata;
}

export interface ToolEntry {
  metadata: ToolMetadata;
  /** Long-form guide rendered under the tool (how it works, references, FAQ). */
  content?: ComponentType<Record<string, unknown>>;
}
