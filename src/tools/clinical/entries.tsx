import type { ToolEntry } from "@/tools/types";
import { Guide } from "./Guide";
import { CLINICAL_INDEX } from "./index.generated";

export const clinicalEntries: ToolEntry[] = CLINICAL_INDEX.map(({ slug, name, description, category, alsoIn, keywords, file }) => ({
  metadata: { slug, name, description, category, alsoIn, keywords, clinicalFile: file, hideHeader: true },
  content: () => <Guide slug={slug} file={file} />,
}));
