import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { imageConverterSeoPages } from "@/lib/seo-configs/image-converter";
import { getActiveCategoryIds, getToolHref } from "@/tools/catalog";
import { toolsRegistry } from "@/tools/registry";

export const dynamic = "force-static";

type Entry = MetadataRoute.Sitemap[number];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const entry = (path: string, changeFrequency: Entry["changeFrequency"], priority: number): Entry => ({
    url: new URL(path, siteConfig.url).toString(),
    lastModified,
    changeFrequency,
    priority,
  });

  return [
    entry("/", "weekly", 1),
    ...getActiveCategoryIds().map((id) => entry(`/categories/${id}`, "weekly", 0.8)),
    ...toolsRegistry
      .filter((tool) => !tool.metadata.externalUrl)
      .map((tool) => entry(getToolHref(tool), "monthly", 0.7)),
    ...imageConverterSeoPages.map((page) => entry(`/${page.slug}`, "monthly", 0.6)),
    entry("/about", "yearly", 0.4),
    entry("/contact", "yearly", 0.4),
    entry("/privacy", "yearly", 0.2),
    entry("/terms", "yearly", 0.2),
    entry("/disclaimer", "yearly", 0.2),
  ];
}
