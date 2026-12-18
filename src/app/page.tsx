import Link from "next/link";
import { siteConfig } from "@/config/site";
import { getCategoriesWithCounts, getListings } from "@/tools/catalog";
import { isGame } from "@/tools/listing";
import { FEATURED_SLUGS } from "@/config/featured";
import { getCategory, isClinical } from "@/config/categories";
import { RhythmStrip } from "@/components/home/RhythmStrip";
import { IndexSection } from "@/components/home/IndexSection";
import { SpecialtyGrid } from "@/components/home/SpecialtyGrid";
import { ToolSearch } from "@/components/search/ToolSearch";

const PRINCIPLES = [
  {
    term: "On your device",
    detail:
      "Calculators, wheels and converters compute in the browser tab. Tool inputs are never recorded. The exceptions say so on screen: device-to-device file transfer, and the optional mood log you save to your own account.",
  },
  {
    term: "Usage counts",
    detail:
      "We record page views (the page, your browser type and the referring site) to see which tools get used and which need work.",
  },
  {
    term: "Offline",
    detail:
      "Install Clinikkit from your browser menu and the pages you have opened keep working without a connection.",
  },
  {
    term: "Not a diagnosis",
    detail:
      "Each guide names the reference a tool follows. Results support clinical judgement; they do not replace it or your local protocol.",
  },
] as const;

export default function HomePage() {
  const listings = getListings();
  const gameCount = listings.filter(isGame).length;
  const toolCount = listings.length - gameCount;
  const featured = FEATURED_SLUGS.flatMap((slug) => listings.find((tool) => tool.slug === slug) ?? []);
  const clinicalTools = listings.filter((tool) => isClinical(getCategory(tool.category))).length;
  const counts = { all: toolCount, clinical: clinicalTools, utility: toolCount - clinicalTools, games: gameCount };
  const specialties = getCategoriesWithCounts();
  const clinicalCount = specialties.filter(isClinical).length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.name,
    url: siteConfig.url,
    description: siteConfig.description,
    author: { "@type": "Person", name: siteConfig.author.name, url: siteConfig.author.github },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero: statement + search on chart paper's edge, then the live strip */}
      <section aria-labelledby="hero-title" className="page-frame pt-14 pb-10 sm:pt-20 lg:pt-24">
        <h1 id="hero-title" className="display intro text-[length:var(--t-mega)]">
          <span className="block" style={{ ["--i" as string]: 0 }}>
            Clinical tools
          </span>
          <span className="block" style={{ ["--i" as string]: 1 }}>
            that open <span className="text-signal">instantly.</span>
          </span>
        </h1>

        <div className="intro mt-10 grid gap-10 sm:mt-14 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5" style={{ ["--i" as string]: 2 }}>
            <p className="max-w-[44ch] text-lg leading-relaxed text-muted-foreground">
              {toolCount} calculators, eligibility wheels, scores and everyday utilities for clinicians, students and
              anyone with a browser, plus{" "}
              <Link href="/categories/games" className="text-foreground underline decoration-signal underline-offset-4">
                {gameCount} games
              </Link>{" "}
              for the break. No install, no account, no adverts.
            </p>
            <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-border pt-4">
              <div>
                <dt className="meta">Tools</dt>
                <dd className="font-heading text-3xl font-semibold tabular-nums">{toolCount}</dd>
              </div>
              <div>
                <dt className="meta">Subjects</dt>
                <dd className="font-heading text-3xl font-semibold tabular-nums">{clinicalCount}</dd>
              </div>
              <div>
                <dt className="meta">Sign-ups</dt>
                <dd className="font-heading text-3xl font-semibold tabular-nums">0</dd>
              </div>
            </dl>
          </div>
          <div className="lg:col-span-6 lg:col-start-7" style={{ ["--i" as string]: 3 }}>
            {/* Above the search so it stays visible on mobile while the keyboard is open */}
            <RhythmStrip
              height={96}
              labelStart="Lead II · 25 mm/s"
              labelEnd={`${toolCount} tools on file`}
              className="mb-4 border-y border-border"
            />
            <p className="meta mb-3">Find a tool. Each keystroke adds a beat.</p>
            <ToolSearch />
          </div>
        </div>
      </section>

      <IndexSection featured={featured} counts={counts} />

      <SpecialtyGrid />

      {/* Principles: a statement, then the terms it rests on */}
      <section aria-labelledby="principles-title" className="page-frame grid gap-12 py-20 sm:py-28 lg:grid-cols-12">
        <h2 id="principles-title" className="font-heading text-[length:var(--t-l)] leading-[1.12] font-semibold tracking-[-0.03em] lg:col-span-7">
          Fast because it runs on your device. Private for the same reason. Free because a calculator should be.
        </h2>
        <dl className="border-t border-border lg:col-span-5 lg:col-start-8 lg:mt-2">
          {PRINCIPLES.map(({ term, detail }) => (
            <div key={term} className="grid gap-1 border-b border-border py-5 sm:grid-cols-[9rem_1fr] sm:gap-6">
              <dt className="font-semibold">{term}</dt>
              <dd className="text-[0.9375rem] leading-relaxed text-muted-foreground">{detail}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
