// Writes the light index of the clinical calculators that lists and search use. Run: node scripts/build-clinical-index.mjs
// (Node 23.6+ strips TypeScript types natively.)
import fs from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
  resolve: (specifier, context, next) => next(/^\.\.?\/[^.]*$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});

const DEFS = new URL("../src/tools/clinical/defs/", import.meta.url);
const OUT = new URL("../src/tools/clinical/index.generated.ts", import.meta.url);

const items = [];
for (const name of fs.readdirSync(DEFS)) {
  const { default: calcs } = await import(new URL(name, DEFS));
  const file = name.replace(/\.ts$/, "");
  items.push(...calcs.map(({ slug, name, description, category, alsoIn = [], keywords }) => ({ slug, name, description, category, alsoIn, keywords, file })));
}
items.sort((a, b) => a.name.localeCompare(b.name, "en"));

fs.writeFileSync(
  OUT,
  `// Written by scripts/build-clinical-index.mjs. Do not edit.
import type { CategoryId } from "@/config/categories";

export interface ClinicalInfo {
  slug: string;
  name: string;
  description: string;
  category: CategoryId;
  alsoIn: CategoryId[];
  keywords: string[];
  /** File in defs/ that holds it. */
  file: string;
}

export const CLINICAL_INDEX: ClinicalInfo[] = [
${items.map((item) => `  ${JSON.stringify(item)},`).join("\n")}
];
`,
);
// Apart from the index, so that a calculator page does not download the whole list.
fs.writeFileSync(
  new URL("../src/tools/clinical/files.generated.ts", import.meta.url),
  `// Written by scripts/build-clinical-index.mjs. Do not edit.
export const CLINICAL_FILES = ${JSON.stringify([...new Set(items.map((item) => item.file))].sort(), null, 2).replace('\n]', ',\n]')};
`,
);
console.log(`${items.length} calculators indexed`);
