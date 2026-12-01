"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { LISTING_PAGE_SIZE, pageSequence } from "@/lib/pagination";

/**
 * Shared "15 per page, big stacked cards, edge arrows" pager used by the
 * redesigned public Projects / Publications / News listings and the Lab Head
 * dashboard lists. The three listings differ only in what `renderItem`
 * returns — this owns paging, the edge arrows, and the bottom number bar.
 */
export function PagedListing<T>({
  items,
  renderItem,
  getKey,
  pageSize = LISTING_PAGE_SIZE,
  itemNoun = "items",
  ariaLabel = "Pages",
  listClassName = "mt-6 space-y-6 md:space-y-8",
  edgeArrows = true,
}: {
  items: T[];
  /** `index` is the item's position **within the current page** (0-based) —
   * use it for left/right alternation. */
  renderItem: (item: T, index: number) => ReactNode;
  getKey: (item: T, index: number) => string;
  pageSize?: number;
  itemNoun?: string;
  ariaLabel?: string;
  listClassName?: string;
  /** The big viewport-edge "page turn" arrows. On by default for the public
   * listings; the Lab Head dashboard turns them off (they'd collide with the
   * sidebar) and relies on the bottom number bar. */
  edgeArrows?: boolean;
}) {
  const [page, setPage] = useState(1);
  const listTopRef = useRef<HTMLDivElement>(null);

  // Any change to the source list sends the reader back to page 1 — page 8
  // of the old filter is meaningless against the new one.
  useEffect(() => {
    setPage(1);
  }, [items]);

  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageItems = useMemo(
    () => items.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [items, currentPage, pageSize],
  );
  const rangeStart = items.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, items.length);

  function goToPage(next: number) {
    setPage(Math.min(Math.max(1, next), pageCount));
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const multiPage = pageCount > 1;

  return (
    <div>
      <div ref={listTopRef} className="scroll-mt-24" />

      {items.length > 0 && (
        <p className="text-body-sm text-muted-foreground">
          Showing{" "}
          <span className="text-foreground">
            {rangeStart}–{rangeEnd}
          </span>{" "}
          of <span className="text-foreground">{items.length}</span> {itemNoun}
        </p>
      )}

      <div className={listClassName}>
        {pageItems.map((item, i) => (
          <Fragment key={getKey(item, i)}>{renderItem(item, i)}</Fragment>
        ))}
      </div>

      {multiPage && (
        <>
          {/* Fixed "page turn" arrows on the left/right edges of the viewport
              — hidden on narrow screens, where the bottom bar takes over. */}
          {edgeArrows && (
            <>
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="focus-ring fixed left-3 top-1/2 z-30 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-lg backdrop-blur transition hover:border-primary/60 hover:text-primary disabled:cursor-not-allowed disabled:opacity-30 xl:flex"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === pageCount}
                aria-label="Next page"
                className="focus-ring fixed right-3 top-1/2 z-30 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-lg backdrop-blur transition hover:border-primary/60 hover:text-primary disabled:cursor-not-allowed disabled:opacity-30 xl:flex"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <nav className="mt-10 flex flex-col items-center gap-3" aria-label={ariaLabel}>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="focus-ring inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {pageSequence(currentPage, pageCount).map((entry, i) =>
                entry === "…" ? (
                  <span key={`gap-${i}`} className="px-1 text-body-sm text-muted-foreground">
                    …
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => goToPage(entry)}
                    aria-label={`Page ${entry}`}
                    aria-current={entry === currentPage ? "page" : undefined}
                    className={
                      entry === currentPage
                        ? "focus-ring inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-lg border border-primary bg-primary px-2 text-body-sm font-medium text-primary-foreground"
                        : "focus-ring inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-lg border border-border bg-card px-2 text-body-sm text-foreground hover:border-primary/50"
                    }
                  >
                    {entry}
                  </button>
                ),
              )}
              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === pageCount}
                aria-label="Next page"
                className="focus-ring inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">
              Page {currentPage} / {pageCount}
            </p>
          </nav>
        </>
      )}
    </div>
  );
}
