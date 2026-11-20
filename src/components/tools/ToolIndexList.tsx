/**
 * Index rows: the one way tools are listed anywhere on the site.
 * Server-compatible (no hooks), so category and tool pages render it as HTML.
 */
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCategoryLabel } from "@/config/categories";
import { formatEntryNumber, getToolHref, type IndexedTool } from "@/tools/catalog";
import { cn } from "@/lib/utils";

interface ToolIndexListProps {
  items: readonly IndexedTool[];
  /** Hide the specialty label (e.g. on a category page, where it's redundant). */
  hideCategory?: boolean;
  className?: string;
  emptyMessage?: string;
}

function TraceTick() {
  return (
    <svg viewBox="0 0 36 16" aria-hidden className="index-row__tick" fill="none">
      <path d="M0 11h12l2-3 2 3h3l2-10 2 14 2-4h11" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function ToolIndexList({ items, hideCategory, className, emptyMessage = "No tools here yet." }: ToolIndexListProps) {
  if (items.length === 0) {
    return <p className="border-y border-border py-10 text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <ol className={cn("border-t border-border", className)}>
      {items.map(({ tool, number }) => {
        const { metadata } = tool;
        const external = Boolean(metadata.externalUrl);
        const rowContent = (
          <>
            <span className="index-row__no">{formatEntryNumber(number)}</span>
            <span className="index-row__name">{metadata.name}</span>
            <span className="index-row__desc line-clamp-2">{metadata.description}</span>
            <span className="index-row__aside">
              <TraceTick />
              {!hideCategory && <span className="meta hidden sm:inline">{getCategoryLabel(metadata.category)}</span>}
              {external && (
                <span className="meta inline-flex items-center gap-1">
                  Opens site <ArrowUpRight aria-hidden className="size-3" />
                </span>
              )}
            </span>
          </>
        );

        return (
          <li key={metadata.slug}>
            {external ? (
              <a href={metadata.externalUrl} className="index-row" rel="noopener">
                {rowContent}
              </a>
            ) : (
              <Link href={getToolHref(tool)} className="index-row">
                {rowContent}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
