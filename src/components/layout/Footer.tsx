import Link from "next/link";
import { legalNav, primaryNav, siteConfig } from "@/config/site";
import { getCategoriesWithCounts } from "@/tools/catalog";
import { PulseMark } from "@/components/brand/Wordmark";

const linkClass =
  "text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline";

export function Footer() {
  const categories = getCategoriesWithCounts();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-border">
      <div className="page-frame grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-4">
          <p className="max-w-[30ch] font-heading text-2xl leading-tight font-semibold tracking-tight">
            {siteConfig.tagline}
          </p>
          <p className="mt-4 max-w-[38ch] text-sm text-muted-foreground">
            For reference and education. Check every result against your local protocol and clinical judgement.
          </p>
        </div>

        <nav aria-label="Specialties" className="md:col-span-5">
          <h2 className="meta mb-4">Specialties</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
            {categories.map((category) => (
              <li key={category.id}>
                <Link href={`/categories/${category.id}`} className={linkClass}>
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Site" className="grid grid-cols-2 gap-6 md:col-span-3">
          <div>
            <h2 className="meta mb-4">Site</h2>
            <ul className="space-y-2">
              {primaryNav
                .filter((item) => !item.href.startsWith("/#"))
                .map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={linkClass}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              <li>
                <a href={siteConfig.links.github} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  GitHub
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="meta mb-4">Legal</h2>
            <ul className="space-y-2">
              {legalNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>

      <div className="page-frame overflow-hidden" aria-hidden>
        <p className="display translate-y-[0.14em] text-[clamp(4.5rem,21vw,22rem)] text-foreground select-none">
          Clinikkit
        </p>
      </div>

      <div className="border-t border-border">
        <div className="page-frame flex flex-col gap-2 py-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-2">
            <PulseMark className="size-4" />
            &copy; {year} {siteConfig.name}
          </span>
          <span>
            Made by{" "}
            <a href={siteConfig.author.github} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-4">
              {siteConfig.author.name}
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
