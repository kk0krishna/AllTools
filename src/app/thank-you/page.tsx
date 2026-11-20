import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RhythmStrip } from "@/components/home/RhythmStrip";

export const metadata: Metadata = {
  title: "Suggestion sent",
  description: "Your suggestion reached Clinikkit.",
  robots: { index: false },
};

export default function ThankYouPage() {
  return (
    <>
      <section className="page-frame grid gap-8 py-20 sm:py-28 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="meta text-signal">Sent</p>
          <h1 className="display mt-4 text-[length:var(--t-xl)]">Got it. Thank you.</h1>
          <p className="mt-6 max-w-[48ch] text-lg text-muted-foreground">
            Your suggestion arrived. Requests like yours decide which tool gets built next.
          </p>
          <Link href="/#index" className="btn-flood mt-10" data-variant="solid">
            Back to the index <ArrowRight aria-hidden className="arrow size-4" />
          </Link>
        </div>
      </section>
      <RhythmStrip bpm={72} height={120} className="border-t border-border" />
    </>
  );
}
