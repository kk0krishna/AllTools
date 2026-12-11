import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategory, getCategoryLabel } from "@/config/categories";
import { getActiveCategoryIds, getCategoriesWithCounts, getIndexedTools } from "@/tools/catalog";
import { ToolIndexList } from "@/components/tools/ToolIndexList";
import { GamesLanding } from "@/tools/games/GamesLanding";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";

type Props = { params: Promise<{ category: string }> };

export function generateStaticParams() {
  return getActiveCategoryIds().map((category) => ({ category }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const definition = getCategory(category);
  const label = getCategoryLabel(category);
  return {
    title: category === "games" ? "Free browser games" : `${label} tools`,
    description: definition?.summary ?? `Every ${label.toLowerCase()} tool on Clinikkit, free and in your browser.`,
    alternates: { canonical: `/categories/${category}` },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { category } = await params;
  const definition = getCategory(category);
  const items = getIndexedTools().filter((item) => item.tool.metadata.category === category);
  if (!definition || items.length === 0) notFound();

  const isGames = definition.id === "games";
  const others = getCategoriesWithCounts().filter((entry) => entry.id !== category);

  return (
    <>
      <section className="page-frame pt-10 pb-14 sm:pt-14">
        <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/#specialties", label: "Specialties" }, { label: definition.label }]} />

        <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-end">
          <h1 className="display text-[length:var(--t-mega)] lg:col-span-8">{definition.label}</h1>
          <div className="lg:col-span-4">
            <p className="font-heading text-6xl leading-none font-semibold tracking-tighter tabular-nums">
              {String(items.length).padStart(2, "0")}
              <span className="meta ml-3 align-middle tracking-normal">{isGames ? "games" : items.length === 1 ? "tool" : "tools"}</span>
            </p>
            <p className="mt-4 max-w-[42ch] text-muted-foreground">{definition.summary}</p>
          </div>
        </div>
      </section>

      <section aria-label={isGames ? "Games" : `${definition.label} tools`} className="page-frame pb-20">
        {isGames ? <GamesLanding /> : <ToolIndexList items={items} hideCategory />}
      </section>

      <nav aria-label="Other specialties" className="border-t border-border bg-card">
        <div className="page-frame py-14">
          <h2 className="meta mb-5">Other specialties</h2>
          <ul className="flex flex-wrap gap-2">
            {others.map((entry) => (
              <li key={entry.id}>
                <Link href={`/categories/${entry.id}`} className="chip">
                  {entry.label}
                  <span className="chip__count">{entry.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </>
  );
}
