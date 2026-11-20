"use client";

import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import { getUserMessage } from "@/lib/errors";

interface ErrorStateProps {
  title?: string;
  error?: unknown;
  /** Error digest from Next.js, shown so a bug report can reference it. */
  digest?: string;
  onRetry?: () => void;
}

export function ErrorState({ title = "This page stopped responding", error, digest, onRetry }: ErrorStateProps) {
  return (
    <section role="alert" className="page-frame grid gap-8 py-24 sm:py-32 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <p className="meta text-signal">Error</p>
        <h1 className="display-xl mt-3">{title}</h1>
        <p className="mt-6 max-w-[52ch] text-muted-foreground">
          {error ? getUserMessage(error) : "Something went wrong while loading this page."} Reloading usually fixes
          it. If it keeps happening, tell us which tool and what you entered.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn-flood" data-variant="solid">
              <RotateCcw aria-hidden className="size-4" />
              Try again
            </button>
          )}
          <Link href="/#index" className="btn-flood">
            Back to the index <ArrowRight aria-hidden className="arrow size-4" />
          </Link>
        </div>
        {digest && <p className="meta mt-8">Reference {digest}</p>}
      </div>
    </section>
  );
}
