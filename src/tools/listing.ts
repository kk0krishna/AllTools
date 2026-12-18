/**
 * What lists and search need to know about a tool, and nothing else.
 *
 * Client components use this and never `registry.ts` or `catalog.ts`: those
 * import every tool on the site.
 */
import { getCategoryLabel } from "@/config/categories";

export interface ToolListing {
  slug: string;
  name: string;
  description: string;
  category: string;
  keywords: readonly string[];
  href: string;
  /** Set when the tool lives on another site. */
  externalUrl?: string;
  /** Stable entry number in the master index (category order, then registry order). */
  number: number;
}

export function formatEntryNumber(number: number): string {
  return String(number).padStart(2, "0");
}

/** Games have their own page and filters, so counts and lists of tools leave them out. */
export function isGame(tool: Pick<ToolListing, "category">): boolean {
  return tool.category === "games";
}

const SUBSCRIPT_ZERO = "₀".charCodeAt(0);

function normalise(value: string): string {
  return value
    .toLowerCase()
    .replace(/[₀-₉]/g, (digit) => String(digit.charCodeAt(0) - SUBSCRIPT_ZERO))
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

/** Lets "cha2ds2vasc", "curb65" and "ckd epi" find names written with hyphens. */
function squash(value: string): string {
  return value.replace(/[^a-z0-9]/g, "");
}

function scoreTerm(term: string, tool: ToolListing): number {
  const name = normalise(tool.name);
  if (name.startsWith(term)) return 8;
  if (name.split(/[^a-z0-9]+/).includes(term)) return 7;
  if (name.includes(term)) return 5;
  const keywords = tool.keywords.map(normalise);
  if (keywords.includes(term)) return 6;
  const squashed = squash(term);
  if (squashed.length > 2 && squash(name).includes(squashed)) return 5;
  if (keywords.some((keyword) => keyword.includes(term) || (squashed.length > 2 && squash(keyword).includes(squashed)))) return 3;
  if (normalise(getCategoryLabel(tool.category)).includes(term)) return 2;
  return normalise(tool.description).includes(term) ? 1 : 0;
}

/**
 * Ranked search over name, keywords, category and description.
 * Every whitespace-separated term must match somewhere; name hits rank highest.
 */
export function searchTools<T extends ToolListing>(query: string, tools: readonly T[]): T[] {
  const terms = normalise(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  return tools
    .map((tool) => {
      const scores = terms.map((term) => scoreTerm(term, tool));
      return { tool, score: scores.includes(0) ? 0 : scores.reduce((total, score) => total + score, 0) };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.tool);
}
