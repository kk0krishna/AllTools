import Link from "next/link";
import { getCategoriesWithCounts, type CategoryWithCount } from "@/tools/catalog";

function Cell({ category }: { category: CategoryWithCount }) {
  return (
    <li className="border-b border-r border-border">
      <Link
        href={`/categories/${category.id}`}
        className="group relative flex h-full min-h-32 flex-col justify-between gap-5 overflow-hidden p-4 sm:min-h-44 sm:p-5"
      >
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-signal transition-transform duration-[var(--dur-m)] ease-[var(--ease-beat)] group-hover:scale-x-100 group-focus-visible:scale-x-100"
        />
        <span className="font-heading text-base font-semibold tracking-tight hyphens-auto sm:text-xl">{category.label}</span>
        <span className="flex items-end justify-between gap-3">
          <span className="line-clamp-3 max-w-[28ch] text-sm text-muted-foreground max-sm:hidden">{category.summary}</span>
          <span className="font-heading text-4xl leading-none font-semibold tracking-tighter tabular-nums transition-transform duration-[var(--dur-m)] ease-[var(--ease-beat)] group-hover:-translate-y-1 sm:text-5xl">
            {String(category.count).padStart(2, "0")}
            <span className="sr-only"> {category.group === "games" ? "games" : category.count === 1 ? "tool" : "tools"}</span>
          </span>
        </span>
      </Link>
    </li>
  );
}

/**
 * Subjects as a wall of facts: the real tool count of each in large tabular
 * figures, hung on hairlines. Each cell links to its category page.
 */
export function SpecialtyGrid() {
  const categories = getCategoriesWithCounts();
  const sections = [
    { title: "MBBS subjects", items: categories.filter(({ group }) => group === "subject") },
    { title: "Specialties", items: categories.filter(({ group }) => group === "specialty") },
    { title: "Everyday and play", items: categories.filter(({ group }) => group === "utility" || group === "games") },
  ];

  return (
    <section id="specialties" aria-labelledby="specialties-title" className="scroll-mt-20 border-y border-border bg-card">
      <div className="page-frame py-20 sm:py-28">
        <div className="grid gap-6 lg:grid-cols-12">
          <h2 id="specialties-title" className="display-xl lg:col-span-6">
            By subject
          </h2>
          <p className="max-w-[46ch] text-muted-foreground lg:col-span-5 lg:col-start-8 lg:self-end">
            All {sections[0].items.length} MBBS subjects and {sections[1].items.length} specialties. A calculator that serves several subjects is listed under each of them.
          </p>
        </div>

        {sections.map(({ title, items }) => (
          <div key={title} className="mt-12">
            <h3 className="meta mb-3">{title}</h3>
            <ul className="grid grid-cols-2 border-t border-l border-border md:grid-cols-3 xl:grid-cols-5">
              {items.map((category) => (
                <Cell key={category.id} category={category} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
