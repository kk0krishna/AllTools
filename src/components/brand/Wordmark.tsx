import { cn } from "@/lib/utils";

/** The brand mark: one QRS complex in a square, the same beat the hero strip draws. */
export function PulseMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-6", className)} fill="none">
      <rect x="0.75" y="0.75" width="22.5" height="22.5" rx="5" className="fill-foreground" />
      <path
        d="M3.5 13.5h5l1.3-2.2 1.4 2.2h1.1l1.6-7.5 1.7 11 1.3-3.5h3.6"
        className="stroke-signal"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <PulseMark />
      <span className="font-heading text-lg font-bold tracking-[-0.04em]">Clinikkit</span>
    </span>
  );
}
