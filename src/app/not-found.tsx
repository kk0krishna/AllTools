import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RhythmStrip } from "@/components/home/RhythmStrip";
import { ToolSearch } from "@/components/search/ToolSearch";

export const metadata: Metadata = {
  title: "Page not found",
  description: "This address doesn't match any page on Clinikkit. Search the tools or go back to the index.",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <>
      <section className="page-frame grid gap-10 pt-20 pb-12 sm:pt-28 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="meta text-signal">404</p>
          <h1 className="display mt-4 text-[var(--t-xl)]">Flatline.</h1>
          <p className="mt-6 max-w-[46ch] text-lg text-muted-foreground">
            No page lives at this address. It may have moved when the tools were reorganised. Start typing below and the
            trace comes back.
          </p>
        </div>
        <div className="flex flex-col justify-end gap-4 lg:col-span-5">
          <ToolSearch />
          <Link href="/#index" className="btn-flood self-start">
            Back to the index <ArrowRight aria-hidden className="arrow size-4" />
          </Link>
        </div>
      </section>
      <RhythmStrip flat height={140} labelStart="Lead II" labelEnd="Asystole" />
    </>
  );
}
