/**
 * Catalog queries over the tool registry.
 *
 * Pure functions with no React or browser dependencies, so they run in
 * server components, at build time (sitemap, static params) and in tests.
 */
import { CATEGORIES, CATEGORY_IDS, type CategoryDefinition } from "@/config/categories";
import { toolsRegistry } from "./registry";
import type { ToolEntry } from "./types";

/** Tools surfaced first when no usage data is available. */
export const FEATURED_SLUGS = [
  "send-to-pc",
  "who-mec-wheel",
  "india-mec-wheel",
  "abg-analyzer",
  "emotion-compass",
  "bmi-calculator",
  "project-reality-matrix",
  "text-to-speech",
] as const;

export function getToolHref(tool: ToolEntry): string {
  return `/tools/${tool.metadata.category}/${tool.metadata.slug}`;
}

export function getToolsInCategory(categoryId: string): ToolEntry[] {
  return toolsRegistry.filter((tool) => tool.metadata.category === categoryId);
}

export function findToolBySlug(slug: string): ToolEntry | undefined {
  return toolsRegistry.find((tool) => tool.metadata.slug === slug);
}

export function getToolsBySlugs(slugs: readonly string[]): ToolEntry[] {
  return slugs.map(findToolBySlug).filter((tool): tool is ToolEntry => tool !== undefined);
}

export function getFeaturedTools(): ToolEntry[] {
  return getToolsBySlugs(FEATURED_SLUGS);
}

export interface CategoryWithCount extends CategoryDefinition {
  count: number;
}

/** Categories in catalogue order, dropping any with no tools yet. */
export function getCategoriesWithCounts(): CategoryWithCount[] {
  return CATEGORY_IDS.map((id) => ({ ...CATEGORIES[id], count: getToolsInCategory(id).length })).filter(
    (category) => category.count > 0,
  );
}

/** Every category id that has at least one tool (for static params and the sitemap). */
export function getActiveCategoryIds(): string[] {
  return getCategoriesWithCounts().map((category) => category.id);
}

/** Games have their own page and filters, so counts and lists of tools leave them out. */
export function isGame(tool: ToolEntry): boolean {
  return tool.metadata.category === "games";
}

export interface IndexedTool {
  tool: ToolEntry;
  /** Stable entry number in the master index (specialty order, then registry order). */
  number: number;
}

let indexCache: IndexedTool[] | null = null;

/** The master index: every tool with a stable, citable entry number. */
export function getIndexedTools(): IndexedTool[] {
  if (!indexCache) {
    const ordered = CATEGORY_IDS.flatMap((id) => getToolsInCategory(id));
    const uncategorised = toolsRegistry.filter((tool) => !ordered.includes(tool));
    indexCache = [...ordered, ...uncategorised].map((tool, position) => ({ tool, number: position + 1 }));
  }
  return indexCache;
}

export function formatEntryNumber(number: number): string {
  return String(number).padStart(2, "0");
}

function normalise(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").trim();
}

/**
 * Ranked search over name, keywords, category and description.
 * Every whitespace-separated term must match somewhere; name hits rank highest.
 */
export function searchTools(query: string, tools: readonly ToolEntry[] = toolsRegistry): ToolEntry[] {
  const terms = normalise(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const scored = tools
    .map((tool) => {
      const name = normalise(tool.metadata.name);
      const category = normalise(CATEGORIES[tool.metadata.category as keyof typeof CATEGORIES]?.label ?? tool.metadata.category);
      const keywords = tool.metadata.keywords.map(normalise);
      const description = normalise(tool.metadata.description);

      let score = 0;
      for (const term of terms) {
        if (name.startsWith(term)) score += 8;
        else if (name.includes(term)) score += 5;
        else if (keywords.some((keyword) => keyword.includes(term))) score += 3;
        else if (category.includes(term)) score += 2;
        else if (description.includes(term)) score += 1;
        else return { tool, score: 0 };
      }
      return { tool, score };
    })
    .filter((entry) => entry.score > 0);

  return scored.sort((a, b) => b.score - a.score).map((entry) => entry.tool);
}
