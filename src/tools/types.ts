import type { ComponentType } from "react";

export interface ToolMetadata {
  name: string;
  description: string;
  /** Category id, one of `CATEGORY_IDS` in `src/config/categories.ts`. */
  category: string;
  slug: string;
  keywords: string[];
  /** Hide the standard title block when the tool renders its own hero. */
  hideHeader?: boolean;
  /** Set when the tool now lives on another site; listings link out instead. */
  externalUrl?: string;
}

export interface ToolComponentProps {
  metadata: ToolMetadata;
}

export interface ToolEntry {
  metadata: ToolMetadata;
  component: ComponentType<ToolComponentProps>;
  /** Long-form guide rendered under the tool (how it works, references, FAQ). */
  content?: ComponentType<Record<string, unknown>>;
}
