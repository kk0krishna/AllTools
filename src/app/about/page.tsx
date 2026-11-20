import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getCategoriesWithCounts, getIndexedTools } from "@/tools/catalog";

export const metadata: Metadata = {
  title: "About",
  description: `Why ${siteConfig.name} exists, how its tools are built, and who makes them.`,
  alternates: { canonical: "/about" },
};

const HOW_IT_WORKS = [
  {
    term: "Static and fast",
    detail: "Every page is prebuilt HTML served from a CDN. There is no server between you and the calculator.",
  },
  {
    term: "Computed locally",
    detail: "Formulas, wheels and file conversions run in your browser, so results appear as you type and inputs stay on your device.",
  },
  {
    term: "Referenced",
    detail: "Clinical tools follow published criteria, and each tool's guide names the source and its limitations.",
  },
  {
    term: "Installable",
    detail: "Add Clinikkit to your home screen and the pages you have opened keep working without a connection.",
  },
] as const;

export default function AboutPage() {
  const toolCount = getIndexedTools().length;
  const specialtyCount = getCategoriesWithCounts().length;

  return (
    <>
      <section className="page-frame grid gap-10 pt-16 pb-20 sm:pt-24 lg:grid-cols-12">
        <h1 className="display text-[length:var(--t-xl)] lg:col-span-9">
          A shelf of tools you can reach for without signing in.
        </h1>
        <p className="max-w-[56ch] text-lg leading-relaxed text-muted-foreground lg:col-span-6 lg:col-start-4">
          {siteConfig.about.description}
        </p>
      </section>

      <section aria-labelledby="how-title" className="border-y border-border bg-card">
        <div className="page-frame grid gap-12 py-20 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 id="how-title" className="font-heading text-[length:var(--t-l)] font-semibold tracking-[-0.03em]">
              How it works
            </h2>
            <p className="mt-6 font-heading text-6xl font-semibold tracking-tighter tabular-nums">
              {toolCount}
              <span className="meta ml-3 align-middle tracking-normal">tools across {specialtyCount} sections</span>
            </p>
          </div>
          <dl className="border-t border-border lg:col-span-7 lg:col-start-6">
            {HOW_IT_WORKS.map(({ term, detail }) => (
              <div key={term} className="grid gap-1 border-b border-border py-6 sm:grid-cols-[11rem_1fr] sm:gap-8">
                <dt className="font-semibold">{term}</dt>
                <dd className="text-muted-foreground">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="maker-title" className="page-frame grid gap-8 py-20 lg:grid-cols-12">
        <h2 id="maker-title" className="font-heading text-[length:var(--t-l)] font-semibold tracking-[-0.03em] lg:col-span-4">
          {siteConfig.about.title}
        </h2>
        <div className="lg:col-span-7 lg:col-start-6">
          <p className="max-w-[56ch] text-muted-foreground">
            Found an error in a formula, or need a score that isn&rsquo;t here yet? Suggestions decide what gets built
            next.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/contact" className="btn-flood" data-variant="solid">
              Suggest a tool <ArrowRight aria-hidden className="arrow size-4" />
            </Link>
            <a href={siteConfig.author.github} target="_blank" rel="noopener noreferrer" className="btn-flood">
              GitHub <ArrowUpRight aria-hidden className="arrow size-4" />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
