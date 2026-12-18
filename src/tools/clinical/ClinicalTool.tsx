"use client";

/** Finds the file a calculator lives in, fetches that file and draws the calculator. */
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { ToolComponentProps } from "@/tools/types";
import { Calculator } from "./Calculator";
import { CLINICAL_FILES } from "./files.generated";
import { loadCalcs } from "./load";

const loading = () => <div aria-busy className="h-96 w-full animate-pulse rounded-[var(--radius)] bg-muted" />;

const FILES: Record<string, ComponentType<{ slug: string }>> = Object.fromEntries(
  CLINICAL_FILES.map((file) => [
    file,
    dynamic(
      async () => {
        const calcs = await loadCalcs(file);
        return function LoadedCalculator({ slug }: { slug: string }) {
          const calc = calcs.find((item) => item.slug === slug);
          return calc ? <Calculator key={slug} calc={calc} /> : null;
        };
      },
      { loading },
    ),
  ]),
);

export function ClinicalTool({ metadata }: ToolComponentProps) {
  const File = FILES[metadata.clinicalFile ?? ""];
  return File ? <File slug={metadata.slug} /> : null;
}
