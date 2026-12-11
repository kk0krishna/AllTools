import Link from "next/link";
import type { CategoryGroup } from "@/config/categories";
import { getCategoriesWithCounts } from "@/tools/catalog";

const GROUP_LABELS: Record<CategoryGroup, string> = { clinical: "Clinical", utility: "Utility", games: "Play" };

/**
 * Specialties as a wall of facts: the real tool count per specialty in large
 * tabular figures, hung on hairlines. Each cell links to its category page.
 */
export function SpecialtyGrid() {
  const categories = getCategoriesWithCounts();
  const clinical = categories.filter((category) => category.group === "clinical").length;
  const utility = categories.filter((category) => category.group === "utility").length;

  return (
    <section id="specialties" aria-labelledby="specialties-title" className="scroll-mt-20 border-y border-border bg-card">
      <div className="page-frame py-20 sm:py-28">
        <div className="grid gap-6 lg:grid-cols-12">
          <h2 id="specialties-title" className="display-xl lg:col-span-6">
            By specialty
          </h2>
          <p className="max-w-[46ch] text-muted-foreground lg:col-span-5 lg:col-start-8 lg:self-end">
            {clinical} clinical specialties, {utility} kinds of everyday utility and a shelf of games. Each page lists what is in it and what it is for.
          </p>
        </div>

        <ul className="mt-12 grid grid-cols-2 border-l border-t border-border md:grid-cols-3 xl:grid-cols-4">
          {categories.map((category) => (
            <li key={category.id} className="border-b border-r border-border">
              <Link
                href={`/categories/${category.id}`}
                className="group relative flex h-full min-h-44 flex-col justify-between gap-6 overflow-hidden p-4 sm:min-h-52 sm:p-6"
              >
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-signal transition-transform duration-[var(--dur-m)] ease-[var(--ease-beat)] group-hover:scale-x-100 group-focus-visible:scale-x-100"
                />
                <span className="flex items-start justify-between gap-3">
                  <span className="font-heading text-lg font-semibold tracking-tight sm:text-xl">{category.label}</span>
                  <span className="meta pt-1">{GROUP_LABELS[category.group]}</span>
                </span>
                <span className="flex items-end justify-between gap-3">
                  <span className="line-clamp-3 max-w-[28ch] text-sm text-muted-foreground max-sm:hidden">{category.summary}</span>
                  <span className="font-heading text-5xl leading-none font-semibold tracking-tighter tabular-nums transition-transform duration-[var(--dur-m)] ease-[var(--ease-beat)] group-hover:-translate-y-1 sm:text-6xl">
                    {String(category.count).padStart(2, "0")}
                    <span className="sr-only"> {category.group === "games" ? "games" : category.count === 1 ? "tool" : "tools"}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
