import { notFound } from "next/navigation";
import { imageConverterSeoPages } from "@/lib/seo-configs/image-converter";
import { ImageConverterTool } from "@/tools/everyday/image-converter";
import { Metadata } from "next";

// Next.js requires params to be awaited in page components for dynamic routes
// See: https://nextjs.org/docs/app/building-your-application/routing/dynamic-routes
interface SeoPageProps {
  params: Promise<{
    seoSlug: string;
  }>;
}

export function generateStaticParams() {
  return imageConverterSeoPages.map((page) => ({
    seoSlug: page.slug,
  }));
}

export async function generateMetadata(props: SeoPageProps): Promise<Metadata> {
  const params = await props.params;
  const page = imageConverterSeoPages.find((p) => p.slug === params.seoSlug);
  if (!page) {
    return {};
  }
  return {
    title: page.title,
    description: page.description,
  };
}

export default async function SeoPage(props: SeoPageProps) {
  const params = await props.params;
  const page = imageConverterSeoPages.find((p) => p.slug === params.seoSlug);
  
  if (!page) {
    notFound();
  }

  return (
    <>
      <header className="page-frame grid gap-6 pt-12 pb-10 sm:pt-16 lg:grid-cols-12 lg:items-end">
        <h1 className="display-xl lg:col-span-7">{page.h1}</h1>
        <p className="max-w-[46ch] text-lg text-muted-foreground lg:col-span-5">{page.description}</p>
      </header>

      <div className="mx-auto w-full max-w-6xl px-[var(--gutter)] pb-16">
        <ImageConverterTool initialReq={page.preset} />
      </div>

      <section aria-label="Guide" className="border-t border-border bg-card">
        <div className="page-frame grid gap-10 py-16 sm:py-20 lg:grid-cols-12">
          <p className="meta lg:col-span-3">Guide · {page.h1}</p>
          <article className="prose-clinical lg:col-span-8">
            <h2>How it works</h2>
            <p>{page.content.explanation}</p>
            {page.content.faq.length > 0 && (
              <>
                <h2>Questions</h2>
                {page.content.faq.map((item) => (
                  <details key={item.q}>
                    <summary>{item.q}</summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </>
            )}
          </article>
        </div>
      </section>
    </>
  );
}
