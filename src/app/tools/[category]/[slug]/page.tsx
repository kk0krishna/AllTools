import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCategoryLabel } from "@/config/categories";
import { siteConfig } from "@/config/site";
import { getAllTools, getToolBySlug } from "@/tools/registry";
import { getIndexedTools, formatEntryNumber } from "@/tools/catalog";
import { getGame } from "@/tools/games/metadata";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { ToolIndexList } from "@/components/tools/ToolIndexList";

type Props = { params: Promise<{ category: string; slug: string }> };

const RELATED_LIMIT = 4;

export function generateStaticParams() {
  return getAllTools().map(({ metadata }) => ({ category: metadata.category, slug: metadata.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, slug } = await params;
  const tool = getToolBySlug(category, slug);
  if (!tool) return { title: "Tool not found" };

  const { metadata } = tool;
  const path = `/tools/${category}/${slug}`;
  const icon = (size: number) => ({
    url: `/tools-icons/${slug}/icon-${size}x${size}.png`,
    sizes: `${size}x${size}`,
    type: "image/png",
  });

  return {
    title: metadata.name,
    description: metadata.description,
    keywords: metadata.keywords,
    alternates: { canonical: path },
    manifest: `/tools-icons/${slug}/manifest.json`,
    icons: { icon: [icon(192), icon(512)], shortcut: icon(192).url, apple: [icon(192), icon(512)] },
    appleWebApp: { capable: true, statusBarStyle: "default", title: metadata.name },
    openGraph: { title: metadata.name, description: metadata.description, url: path, type: "website" },
  };
}

function applicationCategory(category: string): string {
  if (category === "games") return "GameApplication";
  if (category === "entertainment") return "EntertainmentApplication";
  if (category === "office") return "BusinessApplication";
  if (["calculators", "everyday", "developer", "audio", "freelancing"].includes(category)) return "UtilitiesApplication";
  return "HealthApplication";
}

export default async function ToolPage({ params }: Props) {
  const { category, slug } = await params;
  const tool = getToolBySlug(category, slug);
  if (!tool) notFound();

  const { metadata, component: ToolComponent, content: ToolContent } = tool;
  const categoryLabel = getCategoryLabel(category);
  const indexed = getIndexedTools();
  const entry = indexed.find((item) => item.tool === tool);
  const genre = category === "games" ? getGame(slug)?.genre : undefined;
  const sameGenre = (other: string) => genre !== undefined && getGame(other)?.genre === genre;
  const related = indexed
    .filter((item) => item.tool.metadata.category === category && item.tool !== tool)
    // For a game, the same kind of game comes first.
    .sort((a, b) => Number(sameGenre(b.tool.metadata.slug)) - Number(sameGenre(a.tool.metadata.slug)))
    .slice(0, RELATED_LIMIT);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: metadata.name,
    url: new URL(`/tools/${category}/${slug}`, siteConfig.url).toString(),
    applicationCategory: applicationCategory(category),
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    description: metadata.description,
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="page-frame pt-8 sm:pt-12">
        <Breadcrumbs
          items={[
            { href: "/", label: "Home" },
            { href: `/categories/${category}`, label: categoryLabel },
            { label: metadata.name },
          ]}
        />

        {!metadata.hideHeader && (
          <header className="mt-8 grid gap-6 border-b border-border pb-10 lg:grid-cols-12 lg:items-end">
            <h1 className="display-xl lg:col-span-8">{metadata.name}</h1>
            <div className="lg:col-span-4">
              {entry && <p className="meta mb-2">Entry {formatEntryNumber(entry.number)} · {categoryLabel}</p>}
              <p className="max-w-[46ch] text-muted-foreground">{metadata.description}</p>
            </div>
          </header>
        )}
      </div>

      <div className={`mx-auto w-full px-[var(--gutter)] py-10 sm:py-14 ${metadata.hideHeader ? "max-w-6xl" : "max-w-4xl"}`}>
        <Suspense fallback={<div aria-busy className="h-64 w-full animate-pulse rounded-[var(--radius)] bg-muted" />}>
          <ToolComponent metadata={metadata} />
        </Suspense>
      </div>

      {ToolContent && (
        <section aria-label="Guide" className="border-t border-border bg-card">
          <div className="page-frame grid gap-10 py-16 sm:py-20 lg:grid-cols-12">
            <p className="meta lg:col-span-3">Guide · {metadata.name}</p>
            <article className="prose-clinical min-w-0 lg:col-span-8">
              <ToolContent />
            </article>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="page-frame py-16 sm:py-20">
          <h2 id="related-title" className="font-heading text-[length:var(--t-l)] font-semibold tracking-[-0.03em]">
            More in {categoryLabel}
          </h2>
          <ToolIndexList items={related} hideCategory className="mt-8" />
        </section>
      )}
    </>
  );
}
