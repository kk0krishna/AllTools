import type { ReactNode } from "react";

interface ProsePageProps {
  title: string;
  /** Short line under the title, e.g. "Last updated: September 2026". */
  meta?: string;
  children: ReactNode;
}

/** Layout for long-form text pages (legal, policy). */
export function ProsePage({ title, meta, children }: ProsePageProps) {
  return (
    <div className="page-frame grid gap-10 py-16 sm:py-24 lg:grid-cols-12">
      <header className="lg:col-span-4">
        <h1 className="display-xl">{title}</h1>
        {meta && <p className="meta mt-4">{meta}</p>}
      </header>
      <article className="prose-clinical lg:col-span-7 lg:col-start-6">{children}</article>
    </div>
  );
}
