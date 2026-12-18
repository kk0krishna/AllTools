/**
 * Catalog queries over the tool registry.
 *
 * For server components and build time only: importing this in a client
 * component would send every tool to the browser. Client code uses
 * `./listing.ts` with the list from `/tool-index.json`.
 */
import { CATEGORIES, CATEGORY_IDS, type CategoryDefinition } from "@/config/categories";
import type { ToolListing } from "./listing";
import { toolsRegistry } from "./registry";
import type { ToolEntry } from "./types";

export function getToolHref(tool: ToolEntry): string {
  return `/tools/${tool.metadata.category}/${tool.metadata.slug}`;
}

let listingCache: ToolListing[] | null = null;

/** The master index: every tool with a stable, citable entry number. */
export function getListings(): ToolListing[] {
  if (!listingCache) {
    const place = new Map<string, number>(CATEGORY_IDS.map((id, position) => [id, position]));
    const placeOf = (tool: ToolEntry) => place.get(tool.metadata.category) ?? CATEGORY_IDS.length;
    listingCache = [...toolsRegistry]
      .sort((a, b) => placeOf(a) - placeOf(b))
      .map((tool, position) => {
        const { slug, name, description, category, keywords, externalUrl } = tool.metadata;
        return { slug, name, description, category, keywords, href: getToolHref(tool), externalUrl, number: position + 1 };
      });
  }
  return listingCache;
}

/** A category's own tools, then the ones from other categories that also belong there. */
export function getListingsInCategory(categoryId: string): ToolListing[] {
  const guests = new Set(toolsRegistry.filter(({ metadata }) => metadata.alsoIn?.includes(categoryId)).map(({ metadata }) => metadata.slug));
  const listings = getListings();
  return [...listings.filter((tool) => tool.category === categoryId), ...listings.filter((tool) => guests.has(tool.slug))];
}

export interface CategoryWithCount extends CategoryDefinition {
  count: number;
}

/** Categories in catalogue order, dropping any with no tools yet. */
export function getCategoriesWithCounts(): CategoryWithCount[] {
  return CATEGORY_IDS.map((id) => ({ ...CATEGORIES[id], count: getListingsInCategory(id).length })).filter((category) => category.count > 0);
}

/** Every category id that has at least one tool (for static params and the sitemap). */
export function getActiveCategoryIds(): string[] {
  return getCategoriesWithCounts().map((category) => category.id);
}
